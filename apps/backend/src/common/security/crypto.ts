import { createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';

/** 256 random bits, safe to put in a URL or a cookie. */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Tokens are random and long, so a fast hash is enough to make a stolen database useless. Passwords
 * are neither, which is why they use Argon2id instead.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}

/** Independent keys from one secret, so that a token of one kind is never valid as another kind. */
export function deriveKey(secret: string, purpose: string): Uint8Array {
  return new Uint8Array(hkdfSync('sha256', secret, 'obnovimo', purpose, 32));
}

export function sign(key: Uint8Array, value: string): string {
  return createHmac('sha256', key).update(value).digest('base64url');
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
