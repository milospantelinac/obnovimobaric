import { createHash } from 'node:crypto';
import type { CaptchaChallenge } from '@obnovimo/shared';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createOpenApiDocument } from '../../src/common/openapi/document.js';
import { startApp, type TestApp } from '../support/app.js';

let app: TestApp;
beforeAll(async () => {
  app = await startApp({ CAPTCHA_ENABLED: 'true', RATE_LIMIT_ENABLED: 'false' });
});
afterAll(() => app.close());
afterEach(() => void vi.useRealTimers());

const hash = (text: string): string => createHash('sha256').update(text).digest('hex');

async function solved(): Promise<string> {
  const { salt, challenge, max, signature } = await app.client().get<CaptchaChallenge>('/captcha');
  for (let number = 0; number <= max; number += 1) {
    if (hash(`${salt}:${number}`) === challenge) return `${salt}:${number}:${signature}`;
  }
  throw new Error('The challenge has no solution.');
}

async function report(proof?: string): Promise<{ status: number; code: string | undefined }> {
  const { status, body } = await app
    .client()
    .request<{ code?: string } | undefined>('POST', '/reports', {
      body: { reason: 'OTHER', description: 'Neko traži novac u ime porodice.' },
      ...(proof !== undefined && { headers: { 'X-Captcha': proof } }),
    });
  return { status, code: body?.code };
}
const REFUSED = { status: 403, code: 'CAPTCHA_REQUIRED' };

describe('a form', () => {
  it('arrives with a solved captcha, and only once', async () => {
    const proof = await solved();
    expect((await report(proof)).status).toBe(204);
    expect(await report(proof)).toEqual(REFUSED);
  });

  it('is refused without one', async () => {
    expect(await report()).toEqual(REFUSED);
    expect(await report('')).toEqual(REFUSED);
    expect(await report('x:1:y')).toEqual(REFUSED);
  });

  it('is refused when something in the solution was changed', async () => {
    const [salt = '', number = '', signature = ''] = (await solved()).split(':');
    const [random = '', expires = ''] = salt.split('.');
    const other = (await solved()).split(':');
    for (const proof of [
      `${salt}:${Number(number) + 1}:${signature}`,
      `${random}.${Number(expires) + 1}:${number}:${signature}`,
      `${salt}:${number}:${other[2]}`,
      `${salt}:0${number}:${signature}`,
    ]) {
      expect(await report(proof), proof).toEqual(REFUSED);
    }
    // None of these attempts has used it up.
    expect((await report(`${salt}:${number}:${signature}`)).status).toBe(204);
  });

  it('is refused when the solution has expired', async () => {
    const proof = await solved();
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60_000 });
    expect(await report(proof)).toEqual(REFUSED);
  });
});

it('protects everything that a form sends, and nothing that has to work without one', () => {
  const { paths } = createOpenApiDocument(app.app);
  const open = Object.entries(paths).flatMap(([path, item]) =>
    (['post', 'put', 'patch'] as const)
      .filter((method) => item[method])
      .filter(
        (method) =>
          !item[method]?.parameters?.some((found) => 'name' in found && found.name === 'X-Captcha'),
      )
      .map((method) => `${method.toUpperCase()} ${path.replace('/api/v1', '')}`),
  );
  // Buttons, files and what the page does by itself. A new form must not end up here.
  expect(open.sort()).toEqual([
    'PATCH /providers/mine',
    'POST /admin/notifications/retry',
    'POST /admin/projects/{id}/reviewed',
    'POST /auth/logout',
    'POST /auth/refresh',
    'POST /auth/resend-verification',
    'POST /auth/verify-email',
    'POST /offers/cancel',
    'POST /offers/{id}/cancel',
    'POST /organizations/mine/logo',
    'POST /projects/{id}/contact/reveal',
    'POST /projects/{id}/images',
    'POST /providers/{id}/contact/reveal',
    'POST /requirements/{id}/arrangement',
    'POST /requirements/{id}/cancel',
    'POST /requirements/{id}/reopen',
    'POST /visits',
    'PUT /projects/{id}/images/order',
    'PUT /users/me/reminders',
  ]);
});
