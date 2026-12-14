import { createHash, randomInt } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { CaptchaChallenge } from '@obnovimo/shared';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import { deriveKey, randomToken, safeEqual, sign } from '../common/security/crypto.js';

/** Half of these on average have to be tried: a moment on a phone, a lot for thousands of requests. */
export const CAPTCHA_MAX = 50_000;
export const CAPTCHA_VALID_MS = 10 * 60_000;

/** `salt:number:signature`, where the salt ends with the time at which the challenge expires. */
const PROOF = /^([A-Za-z0-9_-]{43}\.(\d{13})):(\d{1,6}):([A-Za-z0-9_-]{43})$/;

/**
 * Our own CAPTCHA. The browser looks for a number that we have hidden, and people don't have to do
 * anything. Nothing about them is stored, and no other company takes part.
 *
 * A challenge isn't remembered, only signed. What is remembered, until it expires, is that its
 * solution has been used. That is in memory, like the rate limits, so it needs a single instance.
 */
@Injectable()
export class CaptchaService {
  private readonly key: Uint8Array;
  private readonly used = new Map<string, number>();

  constructor(@Inject(ENV) env: Env) {
    this.key = deriveKey(env.AUTH_SECRET, 'captcha');
  }

  create(): CaptchaChallenge {
    const salt = `${randomToken()}.${Date.now() + CAPTCHA_VALID_MS}`;
    const challenge = hashOf(salt, String(randomInt(0, CAPTCHA_MAX + 1)));
    return { salt, challenge, max: CAPTCHA_MAX, signature: sign(this.key, challenge) };
  }

  /** True only once for each challenge. */
  redeem(proof: string | undefined): boolean {
    const [, salt, expires, number, signature] = PROOF.exec(proof ?? '') ?? [];
    if (!salt || !number || !signature) return false;

    const now = Date.now();
    this.forgetExpired(now);
    if (Number(expires) <= now || this.used.has(salt)) return false;
    // The salt is a part of the hash, so a later time of expiry would need another signature.
    if (!safeEqual(sign(this.key, hashOf(salt, number)), signature)) return false;

    this.used.set(salt, Number(expires));
    return true;
  }

  private forgetExpired(now: number): void {
    for (const [salt, expires] of this.used) {
      if (expires <= now) this.used.delete(salt);
    }
  }
}

/** The colon keeps digits of the number from being read as a part of the salt. */
function hashOf(salt: string, number: string): string {
  return createHash('sha256').update(`${salt}:${number}`).digest('hex');
}
