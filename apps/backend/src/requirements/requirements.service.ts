import { Injectable } from '@nestjs/common';
import {
  formatQuantity,
  LIMITS,
  normalizeForSearch,
  type OwnerRequirement,
  PUBLIC_PROJECT_STATUSES,
} from '@obnovimo/shared';
import type { RequirementData } from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import type {
  ReconstructionProject,
  Requirement,
  RequirementCategory,
} from '../generated/prisma/client.js';
import { OpenOffersService } from '../projects/open-offers.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import type { OwnerRequirementRow } from '../projects/project.includes.js';
import { toOwnerRequirement } from '../projects/project.mapper.js';
import { RequirementStateService } from './requirement-state.service.js';

/** What a family needs, as the family manages it. */
@Injectable()
export class RequirementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
    private readonly openOffers: OpenOffersService,
    private readonly state: RequirementStateService,
  ) {}

  async create(
    auth: AuthContext,
    projectId: string,
    data: RequirementData,
  ): Promise<OwnerRequirement> {
    const row = await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lockOwnEditable(tx, auth, projectId);
      assertNeedsHelp(project);

      const count = await tx.requirement.count({
        where: { projectId, status: { not: 'CANCELLED' } },
      });
      if (count >= LIMITS.requirementsPerProject) {
        throw AppError.conflict(
          'TOO_MANY_REQUIREMENTS',
          `Projekat može imati najviše ${LIMITS.requirementsPerProject} potreba.`,
        );
      }

      const category = await this.findCategory(tx, data);
      const created = await tx.requirement.create({
        data: {
          projectId,
          type: data.type,
          ...commonFields(data, category),
          ...urgency(data),
          ...(data.type === 'MATERIAL'
            ? {
                requiredQuantity: data.requiredQuantity,
                unit: data.unit,
                material: { create: materialFields(data) },
              }
            : { service: { create: serviceFields(data) } }),
        },
      });

      if (isPublic(project)) {
        await tx.projectUpdate.create({
          data: {
            projectId,
            type: 'REQUIREMENT_ADDED',
            requirementId: created.id,
            title: data.title,
            // The amount as it was on that day, even if it is corrected later.
            body:
              data.type === 'MATERIAL' ? formatQuantity(data.requiredQuantity, data.unit) : null,
          },
        });
      }
      return this.finish(tx, project, created.id);
    });
    return toOwnerRequirement(row);
  }

  async update(
    auth: AuthContext,
    requirementId: string,
    data: RequirementData,
  ): Promise<OwnerRequirement> {
    const row = await this.prisma.$transaction(async (tx) => {
      const { project, requirement } = await this.state.lockOwn(tx, auth, requirementId);
      this.access.assertEditable(project);
      if (requirement.status === 'CANCELLED') {
        throw AppError.conflict(
          'REQUIREMENT_CANCELLED',
          'Ova potreba je otkazana. Prvo je vratite, pa je onda izmenite.',
        );
      }
      if (data.type !== requirement.type) {
        throw AppError.field('type', 'Materijal ne može da se pretvori u uslugu, niti obrnuto.');
      }
      if (data.type === 'MATERIAL') assertQuantityStillFits(requirement, data);

      const category = await this.findCategory(tx, data, requirement.categoryId);
      await tx.requirement.update({
        where: { id: requirementId },
        data: {
          ...commonFields(data, category),
          ...urgency(data, requirement),
          ...(data.type === 'MATERIAL'
            ? {
                requiredQuantity: data.requiredQuantity,
                unit: data.unit,
                material: { update: materialFields(data) },
              }
            : { service: { update: serviceFields(data) } }),
        },
      });
      return this.finish(tx, project, requirementId);
    });
    return toOwnerRequirement(row);
  }

  /**
   * "Somebody will bring this", for help that was agreed over the phone. It is only a label: nothing
   * is counted, and the need stays open until the family confirms that the help is there.
   */
  async setArranged(
    auth: AuthContext,
    requirementId: string,
    arranged: boolean,
  ): Promise<OwnerRequirement> {
    const row = await this.prisma.$transaction(async (tx) => {
      const { project, requirement } = await this.state.lockOwn(tx, auth, requirementId);
      this.access.assertEditable(project);
      if (requirement.status !== 'OPEN' && requirement.status !== 'PARTIALLY_FULFILLED') {
        throw AppError.conflict('REQUIREMENT_CLOSED', 'Ova potreba više nije otvorena.');
      }
      await tx.requirement.update({
        where: { id: requirementId },
        data: { arrangedAt: arranged ? (requirement.arrangedAt ?? new Date()) : null },
      });
      return this.state.recalculate(tx, requirementId);
    });
    return toOwnerRequirement(row);
  }

  /** "We don't need this any more." What has already arrived stays recorded. */
  async cancel(auth: AuthContext, requirementId: string): Promise<OwnerRequirement> {
    const row = await this.prisma.$transaction(async (tx) => {
      const { project, requirement } = await this.state.lockOwn(tx, auth, requirementId);
      this.access.assertEditable(project);
      if (requirement.status === 'CANCELLED') return requirement;

      await tx.requirement.update({
        where: { id: requirementId },
        data: { status: 'CANCELLED', arrangedAt: null },
      });
      await this.openOffers.close(tx, project, requirementId);
      return this.finish(tx, project, requirementId);
    });
    return toOwnerRequirement(row);
  }

  async reopen(auth: AuthContext, requirementId: string): Promise<OwnerRequirement> {
    const row = await this.prisma.$transaction(async (tx) => {
      const { project, requirement } = await this.state.lockOwn(tx, auth, requirementId);
      this.access.assertEditable(project);
      assertNeedsHelp(project);
      if (requirement.status !== 'CANCELLED') return requirement;
      return this.finish(tx, project, requirementId, { reopen: true });
    });
    return toOwnerRequirement(row);
  }

  /** Only something nobody has reacted to can disappear without a trace. */
  async delete(auth: AuthContext, requirementId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { project } = await this.state.lockOwn(tx, auth, requirementId);
      this.access.assertEditable(project);
      const [offers, contributions] = [
        await tx.assistanceOffer.count({ where: { requirementId } }),
        await tx.contribution.count({ where: { requirementId } }),
      ];
      if (offers + contributions > 0) {
        throw AppError.conflict(
          'REQUIREMENT_IN_USE',
          'Za ovu potrebu već postoje ponude ili potvrđena pomoć. Umesto brisanja, označite da više nije potrebna.',
        );
      }
      await tx.requirement.delete({ where: { id: requirementId } });
      await this.access.refresh(tx, project, { content: true });
    });
  }

  private async finish(
    tx: Transaction,
    project: ReconstructionProject,
    requirementId: string,
    options?: { reopen?: boolean },
  ): Promise<OwnerRequirementRow> {
    const row = await this.state.recalculate(tx, requirementId, options);
    await this.access.refresh(tx, project, { content: true, activity: isPublic(project) });
    return row;
  }

  private async findCategory(
    tx: Transaction,
    data: RequirementData,
    currentCategoryId?: string,
  ): Promise<RequirementCategory> {
    const category = await tx.requirementCategory.findFirst({
      where: {
        id: data.categoryId,
        type: data.type,
        // A category that has been retired since stays valid where it is already in use.
        OR: [{ isActive: true }, ...(currentCategoryId ? [{ id: currentCategoryId }] : [])],
      },
    });
    if (!category) throw AppError.field('categoryId', 'Izaberite kategoriju sa liste.');
    return category;
  }
}

function isPublic(project: ReconstructionProject): boolean {
  return (PUBLIC_PROJECT_STATUSES as readonly string[]).includes(project.status);
}

function assertNeedsHelp(project: ReconstructionProject): void {
  if (project.status !== 'COMPLETED') return;
  throw AppError.conflict(
    'PROJECT_COMPLETED',
    'Obnova je označena kao završena. Ako je potrebno još nešto, prvo ponovo otvorite projekat.',
  );
}

function assertQuantityStillFits(
  requirement: OwnerRequirementRow,
  data: Extract<RequirementData, { type: 'MATERIAL' }>,
): void {
  if (requirement.confirmedQuantity.isZero() || !requirement.unit) return;
  if (data.unit !== requirement.unit) {
    throw AppError.field(
      'unit',
      'Jedinica mere ne može da se promeni, jer je deo materijala već stigao.',
    );
  }
  if (requirement.confirmedQuantity.gt(data.requiredQuantity)) {
    const confirmed = formatQuantity(requirement.confirmedQuantity.toNumber(), requirement.unit);
    throw AppError.field(
      'requiredQuantity',
      `Već je potvrđen prijem: ${confirmed}. Potrebna količina ne može biti manja od toga.`,
    );
  }
}

function commonFields(data: RequirementData, category: RequirementCategory) {
  return {
    categoryId: category.id,
    title: data.title,
    description: data.description ?? null,
    searchText: requirementSearchText(data, category.name),
  };
}

function materialFields(data: Extract<RequirementData, { type: 'MATERIAL' }>) {
  return {
    dimensions: data.dimensions ?? null,
    specifications: data.specifications ?? null,
    condition: data.condition,
  };
}

function serviceFields(data: Extract<RequirementData, { type: 'SERVICE' }>) {
  return {
    estimatedScope: data.estimatedScope ?? null,
    estimatedDuration: data.estimatedDuration ?? null,
    workersNeeded: data.workersNeeded ?? null,
    requiredQualifications: data.requiredQualifications ?? null,
    safetyRestrictions: data.safetyRestrictions ?? null,
  };
}

/**
 * "Urgent" is a request until a moderator has agreed. Until then the need counts as important, so
 * that the family loses nothing by asking.
 */
function urgency(
  data: RequirementData,
  current?: Requirement,
): Pick<Requirement, 'priority' | 'urgencyStatus' | 'urgencyCriterion'> {
  if (data.priority !== 'URGENT') {
    return { priority: data.priority, urgencyStatus: 'NOT_REQUESTED', urgencyCriterion: null };
  }
  const criterion = data.urgencyCriterion ?? null;
  // The approval was for one stated reason. Another reason is another request.
  const isApproved =
    current?.urgencyStatus === 'APPROVED' && current.urgencyCriterion === criterion;
  return {
    priority: isApproved ? 'URGENT' : 'HIGH',
    urgencyStatus: isApproved ? 'APPROVED' : 'REQUESTED',
    urgencyCriterion: criterion,
  };
}

export function requirementSearchText(
  requirement: {
    title: string;
    description?: string | null;
    dimensions?: string | null;
    specifications?: string | null;
    estimatedScope?: string | null;
    requiredQualifications?: string | null;
  },
  categoryName: string,
): string {
  return normalizeForSearch(
    [
      requirement.title,
      categoryName,
      requirement.dimensions,
      requirement.specifications,
      requirement.estimatedScope,
      requirement.requiredQualifications,
      requirement.description,
    ]
      .filter(Boolean)
      .join(' '),
  );
}
