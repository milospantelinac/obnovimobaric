import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { UserRole, UserStatus } from '@obnovimo/shared';
import type { Request } from 'express';
import { AppError } from '../errors/app-error.js';

/** Who is making the request. Set by AuthGuard after the session has been checked. */
export interface AuthContext {
  userId: string;
  sessionId: string;
  roles: UserRole[];
  status: UserStatus;
  emailVerified: boolean;
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext;
  }
}

export const IS_PUBLIC = 'isPublic';
export const REQUIRED_ROLES = 'requiredRoles';

/** Opens an endpoint to visitors. Everything else requires a session. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const Roles = (...roles: UserRole[]) => SetMetadata(REQUIRED_ROLES, roles);

/** The signed-in user. Only for endpoints that aren't public. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthContext => {
    const auth = context.switchToHttp().getRequest<Request>().auth;
    if (!auth) throw AppError.unauthenticated();
    return auth;
  },
);

/** The signed-in user, or null for a visitor. For public endpoints. */
export const OptionalUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthContext | null =>
    context.switchToHttp().getRequest<Request>().auth ?? null,
);
