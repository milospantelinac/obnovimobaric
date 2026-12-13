import { Injectable, Logger } from '@nestjs/common';
import { CONSENT_DOCUMENTS, type SessionUser } from '@obnovimo/shared';
import type { ChangePasswordInput, LoginInput, RegisterData } from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import { hashToken } from '../common/security/crypto.js';
import { type User, Prisma, type TokenType } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { toSessionUser } from '../users/user.mapper.js';
import { PasswordService } from './password.service.js';
import { SessionsService, type SessionTokens } from './sessions.service.js';

const MINUTE = 60_000;

/** The same answer whether the account doesn't exist, is locked or the password is wrong. */
const LOGIN_FAILED =
  'Adresa e-pošte ili lozinka nisu ispravne. Posle više pogrešnih pokušaja sačekajte nekoliko minuta.';

const FREE_ATTEMPTS = 5;
const MAX_LOCK_MINUTES = 15;

/** At most this many messages of one kind per account and hour. */
const MESSAGES_PER_HOUR = 3;

interface SignedIn {
  user: SessionUser;
  tokens: SessionTokens;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionsService,
    private readonly notifications: NotificationsService,
  ) {}

  async register(data: RegisterData, userAgent: string | undefined): Promise<SignedIn> {
    // Saying that the address is taken is a deliberate choice: see docs/security.md.
    const taken = AppError.conflict(
      'EMAIL_TAKEN',
      'Nalog sa ovom adresom već postoji. Prijavite se ili zatražite novu lozinku.',
      [{ path: 'email', message: 'Nalog sa ovom adresom već postoji.' }],
    );
    const existing = await this.prisma.user.findUnique({
      where: { email: data.email },
      select: { id: true },
    });
    if (existing) throw taken;

    const passwordHash = await this.passwords.hash(data.password);
    const user = await this.prisma
      .$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email: data.email,
            passwordHash,
            displayName: data.displayName,
            roles: [data.accountType],
            lastLoginAt: new Date(),
            familyProfile: {
              create: { phone: data.phone ?? null, contactHours: data.contactHours ?? null },
            },
            consents: {
              create: (['TERMS_OF_USE', 'PRIVACY_POLICY'] as const).map((type) => ({
                type,
                version: CONSENT_DOCUMENTS[type].version,
              })),
            },
          },
        });
        await this.notifications.enqueue(
          tx,
          'ACCOUNT_VERIFICATION',
          { email: created.email, userId: created.id },
          {},
        );
        return created;
      })
      .catch((error: unknown) => {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw taken;
        }
        throw error;
      });

    return this.signIn(user, userAgent);
  }

  async login({ email, password }: LoginInput, userAgent: string | undefined): Promise<SignedIn> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const now = new Date();
    const isLocked = user?.lockedUntil != null && user.lockedUntil > now;
    const isCorrect = await this.passwords.verify(user?.passwordHash, password);

    if (!user || isLocked || !isCorrect) {
      if (user && !isLocked) await this.recordFailedLogin(user);
      throw new AppError(401, 'LOGIN_FAILED', LOGIN_FAILED);
    }
    // Said only to somebody who knows the password.
    if (user.status === 'SUSPENDED') {
      const reason = user.suspensionReason?.replace(/[.\s]+$/, '');
      throw new AppError(
        403,
        'ACCOUNT_SUSPENDED',
        `Ovaj nalog je obustavljen. ${reason ? `Razlog: ${reason}. ` : ''}Javite nam se ako mislite da je u pitanju greška.`,
      );
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: now },
    });
    return this.signIn(user, userAgent);
  }

  async me(auth: AuthContext): Promise<SessionUser> {
    const user = await this.prisma.user.findUnique({ where: { id: auth.userId } });
    if (!user) throw AppError.unauthenticated();
    return toSessionUser(user);
  }

  async verifyEmail(token: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const userId = await this.consumeToken(tx, token, 'EMAIL_VERIFICATION');
      if (userId) {
        await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
        return;
      }
      // Pressed twice, or opened by a mail program before the person did it. The address is still
      // confirmed: if it changes, its old links are deleted.
      const link = await tx.userToken.findUnique({ where: { tokenHash: hashToken(token) } });
      if (link?.type !== 'EMAIL_VERIFICATION' || !link.usedAt) throw invalidLink();
    });
  }

  async resendVerification(auth: AuthContext): Promise<void> {
    if (auth.emailVerified) return;
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: auth.userId } });
    if (await this.sentTooMany(user.id, 'ACCOUNT_VERIFICATION')) {
      throw new AppError(
        429,
        'TOO_MANY_MESSAGES',
        'Poruka je već poslata više puta. Proverite i neželjenu poštu, pa pokušajte ponovo za sat vremena.',
      );
    }
    await this.notifications.enqueue(
      this.prisma,
      'ACCOUNT_VERIFICATION',
      { email: user.email, userId: user.id },
      {},
    );
  }

  /** For people who mistyped their address. The new one has to be verified again. */
  async changeEmail(auth: AuthContext, email: string, password: string): Promise<SessionUser> {
    const user = await this.requirePassword(auth.userId, password);
    if (user.email === email) return toSessionUser(user);

    const taken = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (taken) throw AppError.field('email', 'Nalog sa ovom adresom već postoji.');

    const updated = await this.prisma.$transaction(async (tx) => {
      // Links sent to the old address must not verify the new one.
      await tx.userToken.deleteMany({ where: { userId: user.id } });
      const result = await tx.user.update({
        where: { id: user.id },
        data: { email, emailVerifiedAt: null },
      });
      await this.notifications.enqueue(tx, 'ACCOUNT_VERIFICATION', { email, userId: user.id }, {});
      return result;
    });
    return toSessionUser(updated);
  }

  /** Always succeeds, so nobody can use it to find out who has an account. */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status === 'SUSPENDED') return;
    if (await this.sentTooMany(user.id, 'PASSWORD_RESET')) return;
    await this.notifications.enqueue(
      this.prisma,
      'PASSWORD_RESET',
      { email: user.email, userId: user.id },
      {},
    );
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const passwordHash = await this.passwords.hash(password);
    await this.prisma.$transaction(async (tx) => {
      const userId = await this.consumeToken(tx, token, 'PASSWORD_RESET');
      if (!userId) throw invalidLink();
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          failedLoginCount: 0,
          lockedUntil: null,
          // Opening the link proved that the address is theirs.
          emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        },
      });
      await tx.userToken.deleteMany({ where: { userId, type: 'PASSWORD_RESET' } });
      await this.sessions.revokeAll(tx, userId, 'PASSWORD_RESET');
      await this.notifications.enqueue(tx, 'PASSWORD_CHANGED', { email: user.email, userId }, {});
    });
  }

  async changePassword(auth: AuthContext, input: ChangePasswordInput): Promise<void> {
    const user = await this.requirePassword(auth.userId, input.currentPassword, 'currentPassword');
    const passwordHash = await this.passwords.hash(input.password);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await this.sessions.revokeAll(tx, user.id, 'PASSWORD_CHANGED', auth.sessionId);
      await this.notifications.enqueue(
        tx,
        'PASSWORD_CHANGED',
        { email: user.email, userId: user.id },
        {},
      );
    });
  }

  /** Asks for the password again before something that can't be undone. */
  async requirePassword(userId: string, password: string, field = 'password'): Promise<User> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await this.passwords.verify(user.passwordHash, password))) {
      throw AppError.field(field, 'Lozinka nije ispravna.');
    }
    return user;
  }

  private async signIn(user: User, userAgent: string | undefined): Promise<SignedIn> {
    return {
      user: toSessionUser(user),
      tokens: await this.sessions.create(user.id, userAgent),
    };
  }

  /** After a few free attempts, each failure doubles the waiting time, up to a quarter of an hour. */
  private async recordFailedLogin(user: User): Promise<void> {
    const { failedLoginCount } = await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: { increment: 1 } },
      select: { failedLoginCount: true },
    });
    const excess = failedLoginCount - FREE_ATTEMPTS;
    if (excess < 0) return;

    const minutes = Math.min(MAX_LOCK_MINUTES, 2 ** Math.min(excess, 10));
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lockedUntil: new Date(Date.now() + minutes * MINUTE) },
    });
    this.logger.warn({ userId: user.id, failedLoginCount }, 'Account temporarily locked');
  }

  /** Whose link it is, or null if it is unknown, expired or already used. */
  private async consumeToken(
    tx: Transaction,
    token: string,
    type: TokenType,
  ): Promise<string | null> {
    const tokenHash = hashToken(token);
    // One conditional UPDATE, so that the same link can't be used twice at the same moment.
    const { count } = await tx.userToken.updateMany({
      where: { tokenHash, type, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (count !== 1) return null;
    const { userId } = await tx.userToken.findUniqueOrThrow({ where: { tokenHash } });
    return userId;
  }

  private async sentTooMany(
    userId: string,
    type: 'ACCOUNT_VERIFICATION' | 'PASSWORD_RESET',
  ): Promise<boolean> {
    const recent = await this.prisma.notification.count({
      where: { userId, type, createdAt: { gt: new Date(Date.now() - 60 * MINUTE) } },
    });
    return recent >= MESSAGES_PER_HOUR;
  }
}

function invalidLink(): AppError {
  return new AppError(
    400,
    'INVALID_TOKEN',
    'Link je istekao ili je već iskorišćen. Zatražite novi.',
  );
}
