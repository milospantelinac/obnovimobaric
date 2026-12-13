import { Inject, Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import type { NotificationType } from '@obnovimo/shared';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import { hashToken, randomToken } from '../common/security/crypto.js';
import type { Notification, TokenType } from '../generated/prisma/client.js';
import { InitiativeService } from '../initiative/initiative.service.js';
import { MAIL_TRANSPORT, type MailTransport } from './mail-transport.js';
import { type NotificationPayloads, renderNotification } from './templates.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Waiting time after each failed attempt. After the last one the message is marked as failed. */
const RETRY_DELAYS = [MINUTE, 5 * MINUTE, 15 * MINUTE, HOUR, 3 * HOUR, 12 * HOUR];

export const TOKEN_LIFETIME: Record<TokenType, number> = {
  EMAIL_VERIFICATION: 72 * HOUR,
  PASSWORD_RESET: HOUR,
};

interface Recipient {
  email: string;
  userId?: string | null;
}

/**
 * Transactional e-mail through a database outbox. `enqueue` is called inside the transaction that
 * causes the message, so there is never an e-mail without the event or an event without the e-mail.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly initiative: InitiativeService,
    @Inject(ENV) private readonly env: Env,
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport,
  ) {}

  async enqueue<Type extends NotificationType>(
    tx: Transaction,
    type: Type,
    recipient: Recipient,
    payload: NotificationPayloads[Type],
  ): Promise<void> {
    await tx.notification.create({
      data: {
        type,
        recipientEmail: recipient.email,
        userId: recipient.userId ?? null,
        payload: payload,
      },
    });
  }

  @Interval(5_000)
  async tick(): Promise<void> {
    if (!this.env.BACKGROUND_JOBS_ENABLED || this.running) return;
    this.running = true;
    try {
      await this.deliverPending();
    } catch (error) {
      this.logger.error({ err: error }, 'Could not process the outbox');
    } finally {
      this.running = false;
    }
  }

  /** Sends what is due and returns how many messages were delivered. */
  async deliverPending(limit = 20): Promise<number> {
    const claimed = await this.claim(limit);
    let delivered = 0;
    for (const notification of claimed) {
      if (await this.deliver(notification)) delivered += 1;
    }
    return delivered;
  }

  /**
   * Reserves messages by moving their next attempt into the future. If the process dies while
   * sending, they become due again on their own.
   */
  private async claim(limit: number): Promise<Notification[]> {
    return this.prisma.$transaction(async (tx) => {
      const due = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Notification"
        WHERE status = 'PENDING' AND "nextAttemptAt" <= timezone('utc', now())
        ORDER BY "createdAt"
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED`;
      if (due.length === 0) return [];

      const claimed = await tx.notification.updateManyAndReturn({
        where: { id: { in: due.map((row) => row.id) } },
        data: {
          attempts: { increment: 1 },
          nextAttemptAt: new Date(Date.now() + 5 * MINUTE),
        },
      });
      // UPDATE returns rows in any order, but "your offer was sent" must arrive before "accepted".
      return claimed.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    });
  }

  private async deliver(notification: Notification): Promise<boolean> {
    try {
      const token = await this.issueToken(notification);
      const message = renderNotification(
        notification.type,
        // The payload was written by `enqueue` with the type that belongs to it.
        notification.payload as never,
        {
          brand: (await this.initiative.current()).name,
          siteUrl: this.env.SITE_URL,
          ...(token ? { token } : {}),
        },
      );
      await this.transport.send({ to: notification.recipientEmail, ...message });
      await this.prisma.notification.update({
        where: { id: notification.id },
        data: { status: 'SENT', sentAt: new Date(), payload: {}, lastError: null },
      });
      return true;
    } catch (error) {
      const delay = RETRY_DELAYS[notification.attempts - 1];
      this.logger.warn(
        {
          notificationId: notification.id,
          type: notification.type,
          attempt: notification.attempts,
        },
        `E-mail was not delivered: ${errorSummary(error)}`,
      );
      await this.prisma.notification.update({
        where: { id: notification.id },
        data: {
          lastError: errorSummary(error),
          ...(delay === undefined
            ? { status: 'FAILED' as const }
            : { nextAttemptAt: new Date(Date.now() + delay) }),
        },
      });
      return false;
    }
  }

  /** The database only ever sees the hash of a token. */
  private async issueToken(notification: Notification): Promise<string | undefined> {
    const token = randomToken();

    if (notification.type === 'OFFER_CONFIRMATION') {
      const { offerId } =
        notification.payload as unknown as NotificationPayloads['OFFER_CONFIRMATION'];
      // Nothing to update if the project was deleted in the meantime; the message can still go out.
      await this.prisma.assistanceOffer.updateMany({
        where: { id: offerId },
        data: { cancelTokenHash: hashToken(token) },
      });
      return token;
    }

    const type: TokenType | undefined = {
      ACCOUNT_VERIFICATION: 'EMAIL_VERIFICATION' as const,
      PASSWORD_RESET: 'PASSWORD_RESET' as const,
    }[notification.type as string];
    if (!type || !notification.userId) return undefined;

    await this.prisma.userToken.create({
      data: {
        type,
        userId: notification.userId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + TOKEN_LIFETIME[type]),
      },
    });
    return token;
  }
}

/** SMTP errors can repeat the recipient's address, which doesn't belong in logs. */
function errorSummary(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/[\w.+-]+@[\w.-]+/g, '[e-mail]').slice(0, 500);
}
