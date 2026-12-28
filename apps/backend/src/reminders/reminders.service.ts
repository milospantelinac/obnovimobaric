import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { formatQuantity, type NotificationType, REMINDER_DAYS } from '@obnovimo/shared';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ACTIVE_PROJECT, OUTSTANDING } from '../projects/project.includes.js';

const DAY = 24 * 60 * 60 * 1000;

/** The rest waits for the next day, so that a change of the rules can't write to everybody at once. */
const MESSAGES_PER_DAY = 40;
const NEEDS_IN_MESSAGE = 6;

const REMINDERS: NotificationType[] = ['OFFERS_WAITING', 'HELP_CHECK', 'DRAFT_REMINDER'];

/** Offers that a family hasn't answered. Administrators see the same ones. */
export const WAITING_OFFER = {
  status: 'SUBMITTED',
  anonymizedAt: null,
} satisfies Prisma.AssistanceOfferWhereInput;

/**
 * Messages that nobody asked for, so they are rare: one in a few days at most, once a day in the
 * morning, only to confirmed addresses, and never to somebody who has switched them off.
 */
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Cron('0 10 * * *', { timeZone: 'Europe/Belgrade' })
  async daily(): Promise<void> {
    if (!this.env.BACKGROUND_JOBS_ENABLED || !this.env.REMINDERS_ENABLED) return;
    try {
      const sent = await this.prisma.withJobLock('reminders', (tx) => this.send(tx));
      if (sent) this.logger.log({ job: 'reminders', affected: sent }, 'Reminders are on their way');
    } catch (error) {
      this.logger.error({ err: error, job: 'reminders' }, 'Could not prepare the reminders');
    }
  }

  /** The most useful message first. Whoever gets one is left alone by the others. */
  async send(tx: Transaction, limit = MESSAGES_PER_DAY): Promise<number> {
    let left = limit;
    left -= await this.aboutOffers(tx, left);
    left -= await this.aboutDrafts(tx, left);
    left -= await this.aboutArrivals(tx, left);
    return limit - left;
  }

  private async aboutOffers(tx: Transaction, limit: number): Promise<number> {
    const waiting = {
      ...WAITING_OFFER,
      createdAt: { lt: daysAgo(REMINDER_DAYS.waitingOffers) },
      remindedAt: null,
    } satisfies Prisma.AssistanceOfferWhereInput;
    const projects = await tx.reconstructionProject.findMany({
      where: { ...ACTIVE_PROJECT, owner: reachable(), offers: { some: waiting } },
      orderBy: [{ publishedAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        title: true,
        owner: { select: { id: true, email: true } },
        offers: {
          where: waiting,
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            donorName: true,
            createdAt: true,
            requirement: { select: { title: true } },
          },
        },
      },
    });

    const chosen = onePerOwner(projects).slice(0, limit);
    for (const { id, title, owner, offers } of chosen) {
      await this.notifications.enqueue(
        tx,
        'OFFERS_WAITING',
        { email: owner.email, userId: owner.id },
        {
          projectId: id,
          projectTitle: title,
          offers: offers.map(({ donorName, requirement, createdAt }) => ({
            donorName,
            requirementTitle: requirement.title,
            createdAt: createdAt.toISOString(),
          })),
        },
      );
      // Written past Prisma, which would also move `updatedAt`. The donor's data is deleted a year
      // after that date, and a reminder must not make it longer.
      await tx.$executeRaw`
        UPDATE "AssistanceOffer" SET "remindedAt" = timezone('utc', now())
        WHERE id = ANY(${offers.map((offer) => offer.id)}::uuid[])`;
    }
    return chosen.length;
  }

  private async aboutDrafts(tx: Transaction, limit: number): Promise<number> {
    const drafts = await tx.reconstructionProject.findMany({
      where: {
        status: 'DRAFT',
        draftRemindedAt: null,
        updatedAt: { lt: daysAgo(REMINDER_DAYS.unfinishedDraft) },
        owner: {
          ...reachable(),
          // Whoever has another project already knows how this works.
          projects: { none: { status: { notIn: ['DRAFT', 'ARCHIVED'] } } },
        },
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      select: { id: true, owner: { select: { id: true, email: true } } },
    });

    const chosen = onePerOwner(drafts).slice(0, limit);
    for (const { id, owner } of chosen) {
      await this.notifications.enqueue(
        tx,
        'DRAFT_REMINDER',
        { email: owner.email, userId: owner.id },
        { projectId: id, contactEmail: this.env.CONTACT_EMAIL ?? null },
      );
      // All of them: a second message about another unfinished attempt would only confuse.
      await tx.$executeRaw`
        UPDATE "ReconstructionProject" SET "draftRemindedAt" = timezone('utc', now())
        WHERE "ownerId" = ${owner.id}::uuid AND status = 'DRAFT'`;
    }
    return chosen.length;
  }

  private async aboutArrivals(tx: Transaction, limit: number): Promise<number> {
    const before = daysAgo(REMINDER_DAYS.helpCheck);
    const projects = await tx.reconstructionProject.findMany({
      where: {
        ...ACTIVE_PROJECT,
        owner: reachable(),
        publishedAt: { lt: before },
        OR: [{ helpAskedAt: null }, { helpAskedAt: { lt: before } }],
        requirements: { some: OUTSTANDING },
        // Somebody who has just confirmed a delivery doesn't have to be asked.
        contributions: { none: { confirmedAt: { gte: before } } },
      },
      orderBy: [{ helpAskedAt: { sort: 'asc', nulls: 'first' } }, { publishedAt: 'asc' }],
      select: {
        id: true,
        title: true,
        owner: { select: { id: true, email: true } },
        requirements: {
          where: OUTSTANDING,
          orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
          select: { title: true, unit: true, requiredQuantity: true, confirmedQuantity: true },
        },
      },
    });

    const chosen = onePerOwner(projects).slice(0, limit);
    for (const { id, title, owner, requirements } of chosen) {
      await this.notifications.enqueue(
        tx,
        'HELP_CHECK',
        { email: owner.email, userId: owner.id },
        {
          projectId: id,
          projectTitle: title,
          needCount: requirements.length,
          needs: requirements
            .slice(0, NEEDS_IN_MESSAGE)
            .map((need) =>
              need.unit && need.requiredQuantity
                ? `${need.title}: ${formatQuantity(need.requiredQuantity.minus(need.confirmedQuantity).toNumber(), need.unit)}`
                : need.title,
            ),
        },
      );
      await tx.$executeRaw`
        UPDATE "ReconstructionProject" SET "helpAskedAt" = timezone('utc', now())
        WHERE id = ${id}::uuid`;
    }
    return chosen.length;
  }
}

function reachable(): Prisma.UserWhereInput {
  return {
    status: 'ACTIVE',
    emailVerifiedAt: { not: null },
    remindersEnabled: true,
    notifications: {
      none: { type: { in: REMINDERS }, createdAt: { gte: daysAgo(REMINDER_DAYS.quiet) } },
    },
  };
}

function onePerOwner<Row extends { owner: { id: string } }>(rows: Row[]): Row[] {
  const seen = new Set<string>();
  return rows.filter(({ owner }) => !seen.has(owner.id) && seen.add(owner.id));
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY);
}
