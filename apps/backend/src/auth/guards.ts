import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@obnovimo/shared';
import type { Request } from 'express';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import { AppError } from '../common/errors/app-error.js';
import { IS_PUBLIC, REQUIRED_ROLES } from '../common/http/decorators.js';
import { safeEqual } from '../common/security/crypto.js';
import { AuthCookies } from './auth-cookies.js';
import { SessionsService } from './sessions.service.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const STARTS_SESSION = 'startsSession';

/**
 * For endpoints that work without a session, such as login. A leftover cookie from an old session
 * must not stop anybody from signing in, so only the origin is checked.
 */
export const StartsSession = () => SetMetadata(STARTS_SESSION, true);

/** Global. Every endpoint requires a session unless it is marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly cookies: AuthCookies,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const { access } = this.cookies.read(request);
    if (access) {
      const auth = await this.sessions.authenticate(access);
      if (auth) request.auth = auth;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!request.auth && !isPublic) throw AppError.unauthenticated();
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[] | undefined>(REQUIRED_ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;

    const { auth } = context.switchToHttp().getRequest<Request>();
    if (!auth) throw AppError.unauthenticated();
    if (!required.some((role) => auth.roles.includes(role))) throw AppError.forbidden();
    return true;
  }
}

/**
 * Two independent checks on every request that changes something:
 * 1. The browser says where the request comes from, and it must be our own site.
 * 2. With a session cookie present, the CSRF token must be repeated in a header, which another site
 *    can neither read nor set.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly cookies: AuthCookies,
    @Inject(ENV) private readonly env: Env,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method)) return true;

    if (!this.hasTrustedOrigin(request)) throw this.refused();

    const startsSession = this.reflector.getAllAndOverride<boolean | undefined>(STARTS_SESSION, [
      context.getHandler(),
      context.getClass(),
    ]);
    const { access, refresh, csrf } = this.cookies.read(request);
    if (startsSession || (!access && !refresh)) return true;

    const header = request.header('x-csrf-token');
    if (!header || !csrf || !safeEqual(header, csrf)) throw this.refused();
    if (request.auth && !this.sessions.isValidCsrfToken(csrf, request.auth.sessionId)) {
      throw this.refused();
    }
    return true;
  }

  private hasTrustedOrigin(request: Request): boolean {
    const origin = request.header('origin');
    if (origin !== undefined) return this.env.allowedOrigins.includes(origin);
    // Older browsers and programs send neither header. Programs have no cookies to abuse, and old
    // browsers still have to pass the token check.
    const site = request.header('sec-fetch-site');
    return site === undefined || site === 'same-origin' || site === 'none';
  }

  private refused(): AppError {
    return new AppError(
      403,
      'CSRF_FAILED',
      'Stranica je predugo bila otvorena. Osvežite je pa pokušajte ponovo.',
    );
  }
}
