import { SetMetadata } from '@nestjs/common';
import type { ThrottlerModuleOptions } from '@nestjs/throttler';
import type { Env } from '../config/env.js';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

const REVEALS_PHONE = 'revealsPhone';

/** Counted separately from everything else, with the limit from PHONE_REVEALS_PER_HOUR. */
export const RevealsPhone = () => SetMetadata(REVEALS_PHONE, true);

/**
 * Limits are per address and per endpoint. They slow down abuse and scraping; they can't prevent it,
 * which is why the consent text tells families so.
 *
 * Mobile operators put hundreds of customers behind one address. A lower limit would stop real
 * helpers exactly when the news has just reported about a family.
 */
export function rateLimits(env: Env): ThrottlerModuleOptions {
  return {
    skipIf: () => !env.RATE_LIMIT_ENABLED,
    throttlers: [
      { name: 'default', ttl: MINUTE, limit: 600 },
      {
        name: 'phone',
        ttl: HOUR,
        limit: env.PHONE_REVEALS_PER_HOUR,
        // Replaces the common condition above, so it has to repeat it.
        skipIf: (context) =>
          !env.RATE_LIMIT_ENABLED ||
          Reflect.getMetadata(REVEALS_PHONE, context.getHandler()) !== true,
      },
    ],
  };
}
