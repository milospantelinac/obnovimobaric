import { createHash } from 'node:crypto';
import type { CaptchaChallenge } from '@obnovimo/shared';
import type { APIRequestContext } from '@playwright/test';

/** What a page does before it sends a form, for requests that a test sends by itself. */
export async function captchaHeader(request: APIRequestContext): Promise<{ 'x-captcha': string }> {
  const response = await request.get('/api/v1/captcha');
  const { salt, challenge, max, signature } = (await response.json()) as CaptchaChallenge;
  for (let number = 0; number <= max; number += 1) {
    if (createHash('sha256').update(`${salt}:${number}`).digest('hex') === challenge) {
      return { 'x-captcha': `${salt}:${number}:${signature}` };
    }
  }
  throw new Error('The CAPTCHA has no solution.');
}
