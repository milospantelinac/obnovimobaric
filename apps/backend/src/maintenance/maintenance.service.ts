import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { OPEN_OFFER_STATUSES, RETENTION_DAYS } from '@obnovimo/shared';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { StorageService } from '../media/storage.service.js';
import { AccountErasureService, ANONYMOUS_OFFER } from '../users/account-erasure.service.js';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Keeps the promises of the privacy policy without anybody having to remember them. With several
 * instances of the API, each job still runs only once.
 */
@Injectable()
export class MaintenanceService {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly erasure: AccountErasureService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Cron('17 * * * *')
  async hourly(): Promise<void> {
    if (!this.env.BACKGROUND_JOBS_ENABLED) return;
    await this.run('erase-accounts', () => this.erasure.eraseDue());
  }

  @Cron('40 3 * * *')
  async daily(): Promise<void> {
    if (!this.env.BACKGROUND_JOBS_ENABLED) return;
    await this.run('close-forgotten-offers', () => this.closeForgottenOffers());
    await this.run('anonymize-offers', () => this.anonymizeClosedOffers());
    await this.run('purge-expired', () => this.purgeExpired());
    await this.run('remove-orphaned-photographs', () => this.removeOrphanedImages());
  }

  /**
   * Nobody answered, or nobody wrote down what came of it. After so long nothing will, and without
   * this the donor's phone number would stay for as long as the project does.
   */
  async closeForgottenOffers(): Promise<number> {
    const now = new Date();
    const { count } = await this.prisma.assistanceOffer.updateMany({
      where: {
        status: { in: [...OPEN_OFFER_STATUSES] },
        updatedAt: { lt: daysAgo(RETENTION_DAYS.untouchedOffers) },
      },
      data: { ...ANONYMOUS_OFFER, status: 'CANCELLED', closedAt: now, anonymizedAt: now },
    });
    return count;
  }

  /** Donors' names and contacts are needed only while help is being arranged. */
  async anonymizeClosedOffers(): Promise<number> {
    const { count } = await this.prisma.assistanceOffer.updateMany({
      where: {
        closedAt: { lt: daysAgo(RETENTION_DAYS.closedOffers) },
        anonymizedAt: null,
      },
      data: { ...ANONYMOUS_OFFER, anonymizedAt: new Date() },
    });
    return count;
  }

  async purgeExpired(): Promise<number> {
    const results = await Promise.all([
      this.prisma.userToken.deleteMany({
        where: { expiresAt: { lt: daysAgo(RETENTION_DAYS.usedTokens) } },
      }),
      this.prisma.session.deleteMany({
        where: {
          OR: [
            { expiresAt: { lt: daysAgo(RETENTION_DAYS.endedSessions) } },
            { revokedAt: { lt: daysAgo(RETENTION_DAYS.endedSessions) } },
          ],
        },
      }),
      this.prisma.notification.deleteMany({
        where: {
          OR: [
            { status: 'SENT', sentAt: { lt: daysAgo(RETENTION_DAYS.sentNotifications) } },
            { status: 'FAILED', createdAt: { lt: daysAgo(RETENTION_DAYS.failedNotifications) } },
          ],
        },
      }),
      this.prisma.abuseReport.updateMany({
        where: {
          reporterContact: { not: null },
          handledAt: { lt: daysAgo(RETENTION_DAYS.reporterContact) },
        },
        data: { reporterContact: null },
      }),
      this.prisma.abuseReport.deleteMany({
        where: { handledAt: { lt: daysAgo(RETENTION_DAYS.handledReports) } },
      }),
      this.prisma.visit.deleteMany({
        where: { startedAt: { lt: daysAgo(RETENTION_DAYS.visits) } },
      }),
    ]);
    return results.reduce((total, { count }) => total + count, 0);
  }

  async removeOrphanedImages(): Promise<number> {
    return this.storage.removeOrphans(async (keys) => {
      const [images, logos] = await Promise.all([
        this.prisma.projectImage.findMany({
          where: { storageKey: { in: keys } },
          select: { storageKey: true },
        }),
        this.prisma.organization.findMany({
          where: { logoKey: { in: keys } },
          select: { logoKey: true },
        }),
      ]);
      return new Set([
        ...images.map(({ storageKey }) => storageKey),
        ...logos.flatMap(({ logoKey }) => (logoKey ? [logoKey] : [])),
      ]);
    });
  }

  /** A failure is logged and must not stop the jobs after it. */
  private async run(name: string, job: () => Promise<number>): Promise<void> {
    try {
      const affected = await this.prisma.withJobLock(name, job);
      if (affected) this.logger.log({ job: name, affected }, 'Maintenance job finished');
    } catch (error) {
      this.logger.error({ err: error, job: name }, 'Maintenance job failed');
    }
  }
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY);
}
