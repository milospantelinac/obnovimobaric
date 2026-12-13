import { Inject, Injectable } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import type { SessionTokens } from './sessions.service.js';

const API_PATH = '/api';
const REFRESH_PATH = '/api/v1/auth';

/**
 * - access: sent to the API only, so pages rendered by Nuxt never see it
 * - refresh: sent only to the endpoints that need it
 * - csrf: readable by our own JavaScript, which repeats it in a header
 */
@Injectable()
export class AuthCookies {
  readonly csrfName = 'ob_csrf';
  private readonly accessName: string;
  private readonly refreshName: string;
  private readonly base: CookieOptions;
  private readonly sessionAge: number;

  constructor(@Inject(ENV) env: Env) {
    // With this prefix browsers refuse the cookie unless it arrived over HTTPS.
    const prefix = env.secureCookies ? '__Secure-' : '';
    this.accessName = `${prefix}ob_access`;
    this.refreshName = `${prefix}ob_refresh`;
    this.sessionAge = env.SESSION_DAYS * 24 * 60 * 60 * 1000;
    this.base = { sameSite: 'lax', secure: env.secureCookies };
  }

  set(response: Response, tokens: SessionTokens): void {
    response.cookie(this.accessName, tokens.accessToken, {
      ...this.base,
      httpOnly: true,
      path: API_PATH,
      maxAge: this.sessionAge,
    });
    if (tokens.refreshToken) {
      response.cookie(this.refreshName, tokens.refreshToken, {
        ...this.base,
        httpOnly: true,
        path: REFRESH_PATH,
        maxAge: this.sessionAge,
      });
    }
    response.cookie(this.csrfName, tokens.csrfToken, {
      ...this.base,
      httpOnly: false,
      path: '/',
      maxAge: this.sessionAge,
    });
  }

  clear(response: Response): void {
    response.clearCookie(this.accessName, { ...this.base, httpOnly: true, path: API_PATH });
    response.clearCookie(this.refreshName, { ...this.base, httpOnly: true, path: REFRESH_PATH });
    response.clearCookie(this.csrfName, { ...this.base, path: '/' });
  }

  read(request: Request): { access?: string; refresh?: string; csrf?: string } {
    const cookies = (request.cookies ?? {}) as Record<string, unknown>;
    const get = (name: string): string | undefined => {
      const value = cookies[name];
      return typeof value === 'string' && value !== '' ? value : undefined;
    };
    return {
      access: get(this.accessName),
      refresh: get(this.refreshName),
      csrf: get(this.csrfName),
    };
  }
}
