import { Injectable } from '@nestjs/common';
import { OPEN_OFFER_STATUSES } from '@obnovimo/shared';
import type { Transaction } from '../common/prisma/prisma.service.js';
import type { ReconstructionProject } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';

/**
 * Ends offers that won't turn into help. The other side always hears about it: somebody may already
 * be loading a van, and a family may have stopped looking.
 */
@Injectable()
export class OpenOffersService {
  constructor(private readonly notifications: NotificationsService) {}

  /** The family doesn't need this help any more. */
  async close(
    tx: Transaction,
    project: Pick<ReconstructionProject, 'id' | 'title'>,
    requirementId?: string,
  ): Promise<void> {
    const offers = await tx.assistanceOffer.findMany({
      where: {
        projectId: project.id,
        status: { in: [...OPEN_OFFER_STATUSES] },
        ...(requirementId && { requirementId }),
      },
      select: {
        id: true,
        donorEmail: true,
        donorUserId: true,
        requirement: { select: { title: true } },
      },
    });
    await tx.assistanceOffer.updateMany({
      where: { id: { in: offers.map(({ id }) => id) } },
      data: { status: 'CANCELLED', closedAt: new Date(), cancelTokenHash: null },
    });
    for (const { donorEmail, donorUserId, requirement } of offers) {
      if (!donorEmail) continue;
      await this.notifications.enqueue(
        tx,
        'OFFER_NOT_NEEDED',
        { email: donorEmail, userId: donorUserId },
        { projectTitle: project.title, requirementTitle: requirement.title },
      );
    }
  }

  /** The donor can't help after all. If the family was already counting on it, it is told. */
  async withdraw(tx: Transaction, offerId: string): Promise<void> {
    const { status: previous } = await tx.assistanceOffer.findUniqueOrThrow({
      where: { id: offerId },
      select: { status: true },
    });
    const offer = await tx.assistanceOffer.update({
      where: { id: offerId },
      data: { status: 'CANCELLED', closedAt: new Date(), cancelTokenHash: null },
      include: {
        requirement: { select: { title: true } },
        project: { select: { owner: { select: { id: true, email: true } } } },
      },
    });
    if (previous === 'SUBMITTED') return;

    const { owner } = offer.project;
    await this.notifications.enqueue(
      tx,
      'OFFER_CANCELLED',
      { email: owner.email, userId: owner.id },
      {
        projectId: offer.projectId,
        requirementTitle: offer.requirement.title,
        donorName: offer.donorName,
      },
    );
  }
}
