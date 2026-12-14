import {
  applyDecorators,
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiHeader } from '@nestjs/swagger';
import type { Request } from 'express';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import { AppError } from '../common/errors/app-error.js';
import { CaptchaService } from './captcha.service.js';

const NEEDS_CAPTCHA = 'needsCaptcha';

/** For every endpoint to which a form on the site sends something. */
export const Captcha = () =>
  applyDecorators(
    SetMetadata(NEEDS_CAPTCHA, true),
    ApiHeader({
      name: 'X-Captcha',
      description: 'The solution of a challenge from `GET /captcha`: `salt:number:signature`',
    }),
  );

/** Global, and the last one: a request that is refused anyway doesn't use up a solution. */
@Injectable()
export class CaptchaGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly captcha: CaptchaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    if (!this.env.CAPTCHA_ENABLED) return true;
    if (!this.reflector.get<boolean | undefined>(NEEDS_CAPTCHA, context.getHandler())) return true;

    const request = context.switchToHttp().getRequest<Request>();
    if (this.captcha.redeem(request.header('x-captcha'))) return true;
    throw new AppError(
      403,
      'CAPTCHA_REQUIRED',
      'Nismo uspeli da proverimo da niste robot. Osvežite stranicu i pokušajte ponovo.',
    );
  }
}
