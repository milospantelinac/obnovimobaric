import { Inject, Injectable, Logger } from '@nestjs/common';
import type { SessionInfo } from '@obnovimo/shared';
import { errors, jwtVerify, SignJWT } from 'jose';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import type { AuthContext } from '../common/http/decorators.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import { deriveKey, hashToken, randomToken, safeEqual, sign } from '../common/security/crypto.js';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Two tabs can refresh at the same moment, and a phone can lose the answer on a bad connection. For
 * this long, the previous refresh token still works instead of looking like theft.
 */
const ROTATION_GRACE_MS = 30_000;

const CAN_SIGN_IN = ['ACTIVE', 'DELETION_REQUESTED'];

export interface SessionTokens {
  accessToken: string;
  /** Missing when the previous refresh token was used within the grace period. */
  refreshToken?: string;
  csrfToken: string;
}

@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);
  private readonly accessKey: Uint8Array;
  private readonly csrfKey: Uint8Array;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.accessKey = deriveKey(env.AUTH_SECRET, 'access-token');
    this.csrfKey = deriveKey(env.AUTH_SECRET, 'csrf');
  }

  async create(userId: string, userAgent: string | undefined): Promise<SessionTokens> {
    const refreshToken = randomToken();
    const session = await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: hashToken(refreshToken),
        userAgent: userAgent?.slice(0, 200) ?? null,
        expiresAt: this.newExpiry(),
      },
    });
    return {
      accessToken: await this.signAccessToken(userId, session.id),
      refreshToken,
      csrfToken: this.createCsrfToken(session.id),
    };
  }

  /**
   * Exchanges a refresh token for a new one. Each token works once. If an already used token comes
   * back after the grace period, somebody has a copy, and the whole session ends.
   */
  async rotate(presentedToken: string): Promise<SessionTokens | null> {
    const presentedHash = hashToken(presentedToken);

    return this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Session"
        WHERE "refreshTokenHash" = ${presentedHash} OR "previousTokenHash" = ${presentedHash}
        FOR UPDATE`;
      if (!locked) return null;

      const session = await tx.session.findUniqueOrThrow({
        where: { id: locked.id },
        include: { user: { select: { status: true } } },
      });
      const now = new Date();
      if (session.revokedAt || session.expiresAt <= now) return null;
      if (!CAN_SIGN_IN.includes(session.user.status)) return null;

      const tokens = {
        accessToken: await this.signAccessToken(session.userId, session.id),
        csrfToken: this.createCsrfToken(session.id),
      };

      if (session.refreshTokenHash === presentedHash) {
        const refreshToken = randomToken();
        await tx.session.update({
          where: { id: session.id },
          data: {
            refreshTokenHash: hashToken(refreshToken),
            previousTokenHash: presentedHash,
            rotatedAt: now,
            lastUsedAt: now,
            expiresAt: this.newExpiry(),
          },
        });
        return { ...tokens, refreshToken };
      }

      if (now.getTime() - session.rotatedAt.getTime() <= ROTATION_GRACE_MS) return tokens;

      this.logger.warn({ sessionId: session.id }, 'Refresh token was reused; session revoked');
      await tx.session.update({
        where: { id: session.id },
        data: { revokedAt: now, revokedReason: 'TOKEN_REUSE' },
      });
      return null;
    });
  }

  /** Who a request belongs to. Reads the database, so revoking a session takes effect immediately. */
  async authenticate(accessToken: string): Promise<AuthContext | null> {
    let sessionId: string | undefined;
    try {
      const { payload } = await jwtVerify(accessToken, this.accessKey, {
        algorithms: ['HS256'],
        issuer: 'obnovimo',
      });
      sessionId = typeof payload.sid === 'string' ? payload.sid : undefined;
    } catch (error) {
      if (error instanceof errors.JOSEError) return null;
      throw error;
    }
    if (!sessionId) return null;

    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        revokedAt: true,
        expiresAt: true,
        user: { select: { id: true, roles: true, status: true, emailVerifiedAt: true } },
      },
    });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
    if (!CAN_SIGN_IN.includes(session.user.status)) return null;

    return {
      userId: session.user.id,
      sessionId: session.id,
      roles: session.user.roles,
      status: session.user.status,
      emailVerified: session.user.emailVerifiedAt !== null,
    };
  }

  async revoke(sessionId: string, reason: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  async revokeByRefreshToken(refreshToken: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { refreshTokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'LOGOUT' },
    });
  }

  async revokeAll(
    tx: Transaction,
    userId: string,
    reason: string,
    exceptSessionId?: string,
  ): Promise<void> {
    await tx.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  /** For somebody who has lost a phone, or isn't sure where they are still signed in. */
  async revokeOthers(userId: string, currentSessionId: string): Promise<void> {
    await this.prisma.$transaction((tx) =>
      this.revokeAll(tx, userId, 'REVOKED_BY_USER', currentSessionId),
    );
  }

  async list(userId: string, currentSessionId: string): Promise<SessionInfo[]> {
    const sessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
    });
    return sessions.map((session) => ({
      id: session.id,
      current: session.id === currentSessionId,
      userAgent: session.userAgent,
      createdAt: session.createdAt.toISOString(),
      lastUsedAt: session.lastUsedAt.toISOString(),
    }));
  }

  /** Bound to the session, so a token from one account is useless in another. */
  isValidCsrfToken(token: string, sessionId: string): boolean {
    const [nonce, signature] = token.split('.');
    if (!nonce || !signature) return false;
    return safeEqual(signature, sign(this.csrfKey, `${sessionId}.${nonce}`));
  }

  private createCsrfToken(sessionId: string): string {
    const nonce = randomToken();
    return `${nonce}.${sign(this.csrfKey, `${sessionId}.${nonce}`)}`;
  }

  private signAccessToken(userId: string, sessionId: string): Promise<string> {
    return new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('obnovimo')
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime(`${this.env.ACCESS_TOKEN_MINUTES}m`)
      .sign(this.accessKey);
  }

  private newExpiry(): Date {
    return new Date(Date.now() + this.env.SESSION_DAYS * DAY);
  }
}
