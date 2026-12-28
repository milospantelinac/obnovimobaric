import { Injectable } from '@nestjs/common';
import {
  canRecordContributions,
  formatQuantity,
  OPEN_OFFER_STATUSES,
  type OwnerContribution,
  type Paginated,
  quantityProblem,
} from '@obnovimo/shared';
import type { ConfirmContributionData, PageQuery } from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { pageOf, toPage } from '../common/http/pagination.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import type { AssistanceOffer } from '../generated/prisma/client.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import type { OwnerRequirementRow } from '../projects/project.includes.js';
import { RequirementStateService } from '../requirements/requirement-state.service.js';
import { CONTRIBUTION_INCLUDE, toOwnerContribution } from './contribution.mapper.js';

/**
 * Help that has really arrived. Only the family can say so, which is why everything here requires
 * the owner of the project and there is no version for administrators.
 */
@Injectable()
export class ContributionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
    private readonly requirements: RequirementStateService,
  ) {}

  async confirm(
    auth: AuthContext,
    requirementId: string,
    data: ConfirmContributionData,
  ): Promise<OwnerContribution> {
    const row = await this.prisma.$transaction(async (tx) => {
      // From here on, every other change to this project waits. Two confirmations at the same
      // moment are therefore handled one after the other, and the second one sees the first.
      const { project, requirement } = await this.requirements.lockOwn(tx, auth, requirementId);

      const repeated = await tx.contribution.findUnique({
        where: {
          requirementId_idempotencyKey: { requirementId, idempotencyKey: data.idempotencyKey },
        },
        include: CONTRIBUTION_INCLUDE,
      });
      if (repeated) return repeated;

      if (!canRecordContributions(project.status)) {
        throw AppError.conflict(
          'NOT_PUBLISHED',
          'Prijem pomoći može da se potvrdi tek kada projekat bude objavljen.',
        );
      }
      if (data.type !== requirement.type) {
        throw AppError.field('type', 'Vrsta pomoći ne odgovara ovoj potrebi.');
      }
      if (requirement.status === 'CANCELLED') {
        throw AppError.conflict(
          'REQUIREMENT_CANCELLED',
          'Ova potreba je označena kao nepotrebna. Vratite je, pa onda potvrdite prijem.',
        );
      }
      if (data.type === 'MATERIAL') {
        assertFitsRemaining(requirement, data.quantity);
      } else if (requirement.status === 'FULFILLED') {
        throw AppError.conflict('ALREADY_FULFILLED', 'Ova usluga je već potvrđena kao završena.');
      }

      const offer = data.offerId ? await this.findOpenOffer(tx, requirementId, data.offerId) : null;
      const contribution = await tx.contribution.create({
        data: {
          requirementId,
          projectId: project.id,
          offerId: offer?.id ?? null,
          donorUserId: offer?.donorUserId ?? null,
          organizationId: offer?.organizationId ?? null,
          donorLabel: data.donorLabel ?? offer?.donorName ?? null,
          note: data.note ?? null,
          idempotencyKey: data.idempotencyKey,
          confirmedById: auth.userId,
          ...(data.type === 'MATERIAL'
            ? { quantity: data.quantity }
            : {
                completedScope: data.completedScope,
                completesRequirement: data.completesRequirement,
              }),
        },
        include: CONTRIBUTION_INCLUDE,
      });

      // What was agreed has come. If the rest is agreed too, the family says so again; a label that
      // nobody takes off would keep others from helping.
      await tx.requirement.update({ where: { id: requirementId }, data: { arrangedAt: null } });
      await this.requirements.recalculate(tx, requirementId);
      if (offer) await this.updateOffer(tx, offer);
      await tx.projectUpdate.create({
        data: {
          projectId: project.id,
          type: data.type === 'MATERIAL' ? 'MATERIAL_RECEIVED' : 'SERVICE_COMPLETED',
          requirementId,
          contributionId: contribution.id,
          title: requirement.title,
          body: data.type === 'SERVICE' ? data.completedScope : null,
        },
      });
      await this.access.refresh(tx, project, { activity: true });
      return contribution;
    });
    return toOwnerContribution(row);
  }

  /** Corrects a mistake. The record stays, with the reason, but it no longer counts. */
  async void(
    auth: AuthContext,
    contributionId: string,
    reason: string,
  ): Promise<OwnerContribution> {
    const row = await this.prisma.$transaction(async (tx) => {
      const notFound = AppError.notFound('Potvrda ne postoji.');
      const found = await tx.contribution.findFirst({
        where: { id: contributionId, project: { ownerId: auth.userId } },
        select: { projectId: true },
      });
      if (!found) throw notFound;
      const project = await this.access.lockOwn(tx, auth, found.projectId);

      const contribution = await tx.contribution.findUnique({
        where: { id: contributionId },
        include: { offer: true },
      });
      if (!contribution) throw notFound;
      if (contribution.status === 'VOIDED') {
        throw AppError.conflict('ALREADY_VOIDED', 'Ova potvrda je već poništena.');
      }

      const voided = await tx.contribution.update({
        where: { id: contributionId },
        data: { status: 'VOIDED', voidedAt: new Date(), voidReason: reason },
        include: CONTRIBUTION_INCLUDE,
      });
      await tx.projectUpdate.deleteMany({ where: { contributionId } });
      await this.requirements.recalculate(tx, contribution.requirementId);
      if (contribution.offer) await this.updateOffer(tx, contribution.offer);
      await this.access.refresh(tx, project, { activity: true });
      return voided;
    });
    return toOwnerContribution(row);
  }

  async list(
    auth: AuthContext,
    projectId: string,
    query: PageQuery,
  ): Promise<Paginated<OwnerContribution>> {
    const project = await this.prisma.reconstructionProject.count({
      where: { id: projectId, ownerId: auth.userId },
    });
    if (project === 0) throw AppError.notFound('Projekat ne postoji.');

    const [total, rows] = await Promise.all([
      this.prisma.contribution.count({ where: { projectId } }),
      this.prisma.contribution.findMany({
        where: { projectId },
        orderBy: [{ confirmedAt: 'desc' }, { id: 'asc' }],
        include: CONTRIBUTION_INCLUDE,
        ...pageOf(query),
      }),
    ]);
    return toPage(rows.map(toOwnerContribution), total, query);
  }

  private async findOpenOffer(
    tx: Transaction,
    requirementId: string,
    offerId: string,
  ): Promise<AssistanceOffer> {
    const offer = await tx.assistanceOffer.findFirst({
      where: { id: offerId, requirementId, status: { in: [...OPEN_OFFER_STATUSES] } },
    });
    if (!offer) throw AppError.field('offerId', 'Ova ponuda je već zatvorena ili ne postoji.');
    return offer;
  }

  /**
   * An offer is fulfilled when everything that was offered has arrived. If somebody promised ten
   * sheets and brought five, the offer stays open for the other five.
   */
  private async updateOffer(tx: Transaction, offer: AssistanceOffer): Promise<void> {
    const deliveries = await tx.contribution.findMany({
      where: { offerId: offer.id, status: 'CONFIRMED' },
      select: { quantity: true },
    });
    const delivered = deliveries.reduce(
      (sum, { quantity }) => sum + (quantity?.toNumber() ?? 0),
      0,
    );
    const isFulfilled = deliveries.length > 0 && (!offer.quantity || offer.quantity.lte(delivered));

    await tx.assistanceOffer.update({
      where: { id: offer.id },
      data: {
        status: isFulfilled ? 'FULFILLED' : offer.scheduledFor ? 'SCHEDULED' : 'ACCEPTED',
        closedAt: isFulfilled ? new Date() : null,
      },
    });
  }
}

function assertFitsRemaining(requirement: OwnerRequirementRow, quantity: number): void {
  const { requiredQuantity, confirmedQuantity, unit } = requirement;
  if (!requiredQuantity || !unit) throw new Error(`Material ${requirement.id} has no quantity`);

  const problem = quantityProblem(quantity, unit);
  if (problem) throw AppError.field('quantity', problem);

  const remaining = requiredQuantity.minus(confirmedQuantity);
  if (remaining.gte(quantity)) return;

  const message = remaining.isZero()
    ? 'Za ovu potrebu je već potvrđena cela količina.'
    : `Preostalo je još ${formatQuantity(remaining.toNumber(), unit)}.`;
  throw AppError.conflict(
    'QUANTITY_EXCEEDS_REMAINING',
    `${message} Ako je stiglo više od toga, prvo povećajte potrebnu količinu.`,
    [{ path: 'quantity', message }],
  );
}
