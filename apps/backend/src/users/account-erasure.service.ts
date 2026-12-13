import { Injectable, Logger } from '@nestjs/common';
import { OPEN_OFFER_STATUSES } from '@obnovimo/shared';
import { PrismaService } from '../common/prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { StorageService } from '../media/storage.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { OpenOffersService } from '../projects/open-offers.service.js';

/** What is left of an offer once it no longer says who sent it. Also used for old, closed offers. */
export const ANONYMOUS_OFFER = {
  donorName: 'Anonimno',
  donorPhone: null,
  donorEmail: null,
  description: 'Podaci o ponudi su obrisani.',
  availability: null,
  message: null,
  cancelTokenHash: null,
} satisfies Prisma.AssistanceOfferUpdateManyMutationInput;

@Injectable()
export class AccountErasureService {
  private readonly logger = new Logger(AccountErasureService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly openOffers: OpenOffersService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Erases accounts whose waiting period is over. Returns how many. */
  async eraseDue(): Promise<number> {
    const due = await this.prisma.user.findMany({
      where: { deletionScheduledFor: { lte: new Date() }, NOT: { roles: { has: 'ADMIN' } } },
      select: { id: true },
      orderBy: { deletionScheduledFor: 'asc' },
    });
    let erased = 0;
    for (const { id } of due) {
      try {
        await this.erase(id);
        erased += 1;
      } catch (error) {
        // One account that can't be erased must not keep all the others waiting.
        this.logger.error({ err: error, userId: id }, 'Account could not be erased');
      }
    }
    return erased;
  }

  /**
   * Deletes the account, its projects and photographs. Help that the person gave to others stays
   * recorded, because it belongs to those families, but nothing in it says who it was from.
   */
  private async erase(userId: string): Promise<void> {
    const storageKeys = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: { organization: { select: { logoKey: true } } },
      });
      const images = await tx.projectImage.findMany({
        where: { project: { ownerId: userId } },
        select: { storageKey: true },
      });

      // Everybody who is waiting for this person has to know before the records are gone.
      const projects = await tx.reconstructionProject.findMany({
        where: { ownerId: userId },
        select: { id: true, title: true },
      });
      for (const project of projects) await this.openOffers.close(tx, project);
      const promised = await tx.assistanceOffer.findMany({
        where: { donorUserId: userId, status: { in: [...OPEN_OFFER_STATUSES] } },
        select: { id: true },
      });
      for (const { id } of promised) await this.openOffers.withdraw(tx, id);

      await tx.assistanceOffer.updateMany({
        where: { donorUserId: userId },
        data: { ...ANONYMOUS_OFFER, anonymizedAt: new Date() },
      });
      await tx.contribution.updateMany({
        where: { donorUserId: userId },
        data: { donorLabel: null, note: null },
      });
      await tx.consentRecord.deleteMany({ where: { userId } });
      // What strangers wrote about this person goes too, unless somebody still has to look into it.
      await tx.abuseReport.deleteMany({
        where: {
          handledAt: { not: null },
          OR: [
            { project: { ownerId: userId } },
            { organization: { ownerId: userId } },
            { provider: { ownerId: userId } },
          ],
        },
      });

      // Without the user's ID, because everything with it is about to disappear.
      await this.notifications.enqueue(tx, 'ACCOUNT_DELETED', { email: user.email }, {});
      await tx.auditLog.create({
        data: { action: 'ACCOUNT_ERASED', entityType: 'User', entityId: userId },
      });
      await tx.user.delete({ where: { id: userId } });

      return [
        ...images.map(({ storageKey }) => storageKey),
        ...(user.organization?.logoKey ? [user.organization.logoKey] : []),
      ];
    });

    await Promise.all(storageKeys.map((key) => this.storage.remove(key)));
    this.logger.log({ userId }, 'Account erased');
  }
}
