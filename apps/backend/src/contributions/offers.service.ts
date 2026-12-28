import { Injectable } from '@nestjs/common';
import {
  availableOfferResponses,
  type BulkOfferResult,
  CONSENT_DOCUMENTS,
  type DonorOffer,
  formatPhone,
  formatQuantity,
  LIMITS,
  OFFER_RESPONSES,
  type OfferStatus,
  OPEN_OFFER_STATUSES,
  type OwnerOffer,
  type Paginated,
  quantityProblem,
} from '@obnovimo/shared';
import type {
  BulkOfferData,
  OfferData,
  PageQuery,
  RespondToOfferData,
} from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { pageOf, toPage } from '../common/http/pagination.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import { hashToken } from '../common/security/crypto.js';
import type {
  AssistanceOffer,
  ReconstructionProject,
  Requirement,
} from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { OpenOffersService } from '../projects/open-offers.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { ACTIVE_PROJECT } from '../projects/project.includes.js';
import {
  DONOR_OFFER_INCLUDE,
  OWNER_OFFER_INCLUDE,
  toDonorOffer,
  toOwnerOffer,
} from './contribution.mapper.js';

const HOUR = 60 * 60 * 1000;

/** Nobody can use the form to fill somebody's mailbox. The offers themselves are never lost. */
const MAILS_TO_FAMILY_PER_HOUR = 20;
const MAILS_TO_DONOR_PER_DAY = 5;

const OPEN: OfferStatus[] = [...OPEN_OFFER_STATUSES];

interface PlacedOffer {
  project: ReconstructionProject;
  requirement: Requirement;
  offer: AssistanceOffer;
}

function contactOf({ donorPhone, donorEmail }: AssistanceOffer): string {
  return [donorPhone && formatPhone(donorPhone), donorEmail].filter(Boolean).join(', ');
}

function needText({ requirement, offer }: PlacedOffer): string {
  return offer.quantity && requirement.unit
    ? `${requirement.title} (${formatQuantity(offer.quantity.toNumber(), requirement.unit)})`
    : requirement.title;
}

/** Messages from people who want to help. Nothing in this file touches a confirmed quantity. */
@Injectable()
export class OffersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
    private readonly openOffers: OpenOffersService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(auth: AuthContext | null, requirementId: string, data: OfferData): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const organizationId = data.asOrganization ? await this.organizationOf(tx, auth) : null;
      const placed = await this.place(tx, auth, requirementId, organizationId, data);
      const { project, requirement, offer } = placed;

      await this.notifyFamily(tx, project.ownerId, offer, requirement);
      if (offer.donorEmail && (await this.mayWriteToDonor(tx, offer.donorEmail))) {
        await this.notifications.enqueue(
          tx,
          'OFFER_CONFIRMATION',
          { email: offer.donorEmail },
          {
            offerId: offer.id,
            projectTitle: project.title,
            slug: project.slug,
            requirementTitle: requirement.title,
          },
        );
      }
    });
  }

  /**
   * One form for several needs, also of different families. Each family gets one message with
   * everything that was offered to it. A need that was closed in the meantime doesn't stop the rest.
   */
  async createMany(auth: AuthContext, data: BulkOfferData): Promise<BulkOfferResult> {
    if (!auth.emailVerified) {
      throw AppError.forbidden('Prvo potvrdite adresu e-pošte, pa pošaljite ponudu.');
    }
    const { items, ...common } = data;
    return this.prisma.$transaction(
      async (tx) => {
        const known = await tx.requirement.findMany({
          where: { id: { in: items.map(({ requirementId }) => requirementId) } },
          select: { id: true, title: true, projectId: true },
        });
        const byId = new Map(known.map((row) => [row.id, row]));
        const organizationId = data.asOrganization ? await this.organizationOf(tx, auth) : null;

        const placed: PlacedOffer[] = [];
        const skipped: string[] = [];
        // Always in the same order, so that two companies can't wait for each other forever.
        const ordered = items
          .map((item, index) => ({ ...item, index, found: byId.get(item.requirementId) }))
          .sort((a, b) => (a.found?.projectId ?? '').localeCompare(b.found?.projectId ?? ''));
        for (const { requirementId, quantity, index, found } of ordered) {
          try {
            placed.push(
              await this.place(tx, auth, requirementId, organizationId, { ...common, quantity }),
            );
          } catch (error) {
            if (!(error instanceof AppError)) throw error;
            if (error.statusCode === 400) {
              throw AppError.field(`items.${index}.quantity`, error.message);
            }
            skipped.push(found?.title ?? 'Potreba koja više nije na sajtu');
          }
        }
        if (placed.length === 0) {
          throw AppError.conflict(
            'NOTHING_TO_OFFER',
            'Za ove potrebe ponuda više ne može da se pošalje. Obezbeđene su, ili ste ih već ponudili. Osvežite spisak.',
          );
        }

        const projects = new Map<string, PlacedOffer[]>();
        for (const row of placed) {
          projects.set(row.project.id, [...(projects.get(row.project.id) ?? []), row]);
        }
        for (const rows of projects.values()) await this.notifyFamilyOfMany(tx, rows);

        const donor = await tx.user.findUniqueOrThrow({ where: { id: auth.userId } });
        await this.notifications.enqueue(
          tx,
          'OFFERS_SENT',
          { email: donor.email, userId: donor.id },
          { needs: placed.map(needText), projectCount: projects.size },
        );
        return { sent: placed.length, projectCount: projects.size, skipped };
      },
      { timeout: 30_000 },
    );
  }

  /** Checks everything and stores one offer. Messages are up to the caller. */
  private async place(
    tx: Transaction,
    auth: AuthContext | null,
    requirementId: string,
    organizationId: string | null,
    data: OfferData,
  ): Promise<PlacedOffer> {
    const found = await tx.requirement.findFirst({
      where: { id: requirementId, project: ACTIVE_PROJECT },
      select: { projectId: true },
    });
    if (!found) throw AppError.notFound('Ova potreba više nije javno dostupna.');

    const project = await this.access.lock(tx, found.projectId);
    if (project.ownerId === auth?.userId) {
      throw AppError.conflict('OWN_PROJECT', 'Ovo je Vaš projekat.');
    }
    const requirement = await tx.requirement.findUniqueOrThrow({ where: { id: requirementId } });
    await this.assertAcceptsOffers(tx, requirement, data);

    const offer = await tx.assistanceOffer.create({
      data: {
        requirementId,
        projectId: project.id,
        donorUserId: auth?.userId ?? null,
        organizationId,
        donorName: data.donorName,
        donorPhone: data.phone ?? null,
        donorEmail: data.email ?? null,
        quantity: requirement.type === 'MATERIAL' ? (data.quantity ?? null) : null,
        description: data.description,
        availability: data.availability ?? null,
        message: data.message ?? null,
        consents: {
          create: {
            type: 'OFFER_CONTACT',
            version: CONSENT_DOCUMENTS.OFFER_CONTACT.version,
            userId: auth?.userId ?? null,
          },
        },
      },
    });
    return { project, requirement, offer };
  }

  async listForProject(
    auth: AuthContext,
    projectId: string,
    query: PageQuery,
  ): Promise<Paginated<OwnerOffer>> {
    const project = await this.prisma.reconstructionProject.count({
      where: { id: projectId, ownerId: auth.userId },
    });
    if (project === 0) throw AppError.notFound('Projekat ne postoji.');

    const where = { projectId, anonymizedAt: null };
    const [total, rows] = await Promise.all([
      this.prisma.assistanceOffer.count({ where }),
      this.prisma.assistanceOffer.findMany({
        where,
        // New offers first: the enum starts with SUBMITTED.
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
        include: OWNER_OFFER_INCLUDE,
        ...pageOf(query),
      }),
    ]);
    return toPage(rows.map(toOwnerOffer), total, query);
  }

  async respond(
    auth: AuthContext,
    offerId: string,
    response: RespondToOfferData,
  ): Promise<OwnerOffer> {
    const offer = await this.prisma.$transaction(async (tx) => {
      const found = await tx.assistanceOffer.findFirst({
        where: { id: offerId, project: { ownerId: auth.userId } },
        select: { projectId: true },
      });
      if (!found) throw AppError.notFound('Ponuda ne postoji.');

      const project = await this.access.lockOwn(tx, auth, found.projectId);
      const current = await tx.assistanceOffer.findUniqueOrThrow({
        where: { id: offerId },
        include: { requirement: { select: { title: true } } },
      });
      if (!availableOfferResponses(current.status).includes(response.action)) {
        throw AppError.conflict(
          'OFFER_CLOSED',
          'Na ovu ponudu više ne može da se odgovori. Osvežite stranicu da vidite trenutno stanje.',
        );
      }

      const updated = await tx.assistanceOffer.update({
        where: { id: offerId },
        data: {
          status: OFFER_RESPONSES[response.action].to,
          ...(response.action === 'SCHEDULE' ? { scheduledFor: response.scheduledFor } : {}),
          ...(response.action === 'DECLINE'
            ? { declineReason: response.reason ?? null, closedAt: new Date() }
            : {}),
        },
        include: OWNER_OFFER_INCLUDE,
      });

      if (current.donorEmail) {
        const recipient = { email: current.donorEmail, userId: current.donorUserId };
        const about = {
          projectTitle: project.title,
          slug: project.slug,
          requirementTitle: current.requirement.title,
        };
        if (response.action === 'DECLINE') {
          await this.notifications.enqueue(tx, 'OFFER_DECLINED', recipient, {
            ...about,
            reason: response.reason ?? null,
          });
        } else {
          const contact = await tx.projectContact.findUnique({ where: { projectId: project.id } });
          await this.notifications.enqueue(tx, 'OFFER_ACCEPTED', recipient, {
            ...about,
            familyName: contact?.displayName ?? 'Porodica',
            scheduledFor: updated.scheduledFor,
          });
        }
      }
      return updated;
    });
    return toOwnerOffer(offer);
  }

  async listOwn(auth: AuthContext, query: PageQuery): Promise<Paginated<DonorOffer>> {
    const where = { donorUserId: auth.userId };
    const [total, rows] = await Promise.all([
      this.prisma.assistanceOffer.count({ where }),
      this.prisma.assistanceOffer.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        include: DONOR_OFFER_INCLUDE,
        ...pageOf(query),
      }),
    ]);
    return toPage(rows.map(toDonorOffer), total, query);
  }

  async cancelOwn(auth: AuthContext, offerId: string): Promise<void> {
    await this.cancel(
      { id: offerId, donorUserId: auth.userId },
      AppError.notFound('Ponuda ne postoji.'),
    );
  }

  /** For donors without an account, from the link in the confirmation message. */
  async cancelByToken(token: string): Promise<void> {
    await this.cancel(
      { cancelTokenHash: hashToken(token) },
      new AppError(400, 'INVALID_TOKEN', 'Link nije ispravan ili je ponuda već zatvorena.'),
    );
  }

  private async cancel(
    identity: { id: string; donorUserId: string } | { cancelTokenHash: string },
    notFound: AppError,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const found = await tx.assistanceOffer.findFirst({
        where: identity,
        select: { id: true, projectId: true },
      });
      if (!found) throw notFound;

      await this.access.lock(tx, found.projectId);
      const { status } = await tx.assistanceOffer.findUniqueOrThrow({ where: { id: found.id } });
      if (!OPEN.includes(status)) {
        throw AppError.conflict('OFFER_CLOSED', 'Ova ponuda je već zatvorena.');
      }
      await this.openOffers.withdraw(tx, found.id);
    });
  }

  private async assertAcceptsOffers(
    tx: Transaction,
    requirement: Requirement,
    data: OfferData,
  ): Promise<void> {
    if (requirement.status === 'FULFILLED' || requirement.status === 'CANCELLED') {
      throw AppError.conflict(
        'REQUIREMENT_CLOSED',
        'Ova potreba je u međuvremenu obezbeđena. Pogledajte šta još nedostaje.',
      );
    }
    if (requirement.unit && data.quantity) {
      const problem = quantityProblem(data.quantity, requirement.unit);
      if (problem) throw AppError.field('quantity', problem);
    }

    const open = { requirementId: requirement.id, status: { in: OPEN } };
    const sameContact = [
      ...(data.phone ? [{ donorPhone: data.phone }] : []),
      ...(data.email ? [{ donorEmail: data.email }] : []),
    ];
    if ((await tx.assistanceOffer.count({ where: { ...open, OR: sameContact } })) > 0) {
      throw AppError.conflict(
        'OFFER_EXISTS',
        'Već ste poslali ponudu za ovu potrebu. Porodica će Vam se javiti.',
      );
    }
    if ((await tx.assistanceOffer.count({ where: open })) >= LIMITS.openOffersPerRequirement) {
      throw AppError.conflict(
        'TOO_MANY_OFFERS',
        'Za ovu potrebu već ima mnogo ponuda koje čekaju odgovor. Pogledajte druge potrebe.',
      );
    }
  }

  private async organizationOf(tx: Transaction, auth: AuthContext | null): Promise<string> {
    const organization = auth
      ? await tx.organization.findUnique({ where: { ownerId: auth.userId }, select: { id: true } })
      : null;
    if (!organization) {
      throw AppError.field('asOrganization', 'Na Vašem nalogu ne postoji profil organizacije.');
    }
    return organization.id;
  }

  private async notifyFamilyOfMany(tx: Transaction, rows: PlacedOffer[]): Promise<void> {
    const [first] = rows;
    if (!first) return;
    if (rows.length === 1) {
      await this.notifyFamily(tx, first.project.ownerId, first.offer, first.requirement);
      return;
    }
    const owner = await tx.user.findUniqueOrThrow({ where: { id: first.project.ownerId } });
    await this.notifications.enqueue(
      tx,
      'OFFERS_RECEIVED',
      { email: owner.email, userId: owner.id },
      {
        projectId: first.project.id,
        donorName: first.offer.donorName,
        donorContact: contactOf(first.offer),
        needs: rows.map(needText),
        description: first.offer.description,
        availability: first.offer.availability,
      },
    );
  }

  private async notifyFamily(
    tx: Transaction,
    ownerId: string,
    offer: AssistanceOffer,
    requirement: Requirement,
  ): Promise<void> {
    const recent = await tx.notification.count({
      where: {
        userId: ownerId,
        type: 'OFFER_RECEIVED',
        createdAt: { gt: new Date(Date.now() - HOUR) },
      },
    });
    if (recent >= MAILS_TO_FAMILY_PER_HOUR) return;

    const owner = await tx.user.findUniqueOrThrow({ where: { id: ownerId } });
    await this.notifications.enqueue(
      tx,
      'OFFER_RECEIVED',
      { email: owner.email, userId: ownerId },
      {
        projectId: offer.projectId,
        requirementTitle: requirement.title,
        donorName: offer.donorName,
        donorContact: contactOf(offer),
        quantity:
          offer.quantity && requirement.unit
            ? formatQuantity(offer.quantity.toNumber(), requirement.unit)
            : null,
        description: offer.description,
        availability: offer.availability,
      },
    );
  }

  /** Anybody can type any address into the form, so one address gets only a few messages a day. */
  private async mayWriteToDonor(tx: Transaction, email: string): Promise<boolean> {
    const recent = await tx.notification.count({
      where: {
        recipientEmail: email,
        type: 'OFFER_CONFIRMATION',
        createdAt: { gt: new Date(Date.now() - 24 * HOUR) },
      },
    });
    return recent < MAILS_TO_DONOR_PER_DAY;
  }
}
