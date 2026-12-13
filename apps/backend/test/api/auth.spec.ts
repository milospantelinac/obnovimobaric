import { randomUUID } from 'node:crypto';
import type { SessionInfo, SessionUser } from '@obnovimo/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app.js';
import { PASSWORD, Scenario } from '../support/scenario.js';

let app: TestApp;
let scenario: Scenario;

beforeAll(async () => {
  app = await startApp();
  scenario = new Scenario(app);
});
afterAll(() => app.close());

const registration = (overrides: Record<string, unknown> = {}) => ({
  accountType: 'FAMILY',
  displayName: 'Porodica Test',
  email: `${randomUUID()}@example.com`,
  password: PASSWORD,
  acceptTerms: true,
  acceptPrivacy: true,
  ...overrides,
});

describe('registration', () => {
  it('opens an account, signs in and sends one verification message', async () => {
    const visitor = app.client();
    const email = `Nada.${randomUUID()}@Example.com`;
    const user = await visitor.post<SessionUser>('/auth/register', registration({ email }));

    expect(user).toMatchObject({
      email: email.toLowerCase(),
      roles: ['FAMILY'],
      status: 'ACTIVE',
      emailVerified: false,
    });
    expect(await visitor.get('/auth/me')).toEqual(user);
    const messages = await app.mailFor(user.email);
    expect(messages).toHaveLength(1);
    expect(messages[0]?.text).toContain('http://localhost:3000/potvrda-adrese#');
  });

  it('stores the password only as an Argon2id hash', async () => {
    const { user } = await scenario.signUp();
    const { passwordHash } = await app.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(passwordHash).toMatch(/^\$argon2id\$/);
    expect(passwordHash).not.toContain(PASSWORD);
  });

  it('records which version of the terms was accepted', async () => {
    const { user } = await scenario.signUp();
    const consents = await app.prisma.consentRecord.findMany({ where: { userId: user.id } });
    expect(consents.map(({ type }) => type).sort()).toEqual(['PRIVACY_POLICY', 'TERMS_OF_USE']);
    expect(consents.every(({ version }) => version.length > 0)).toBe(true);
  });

  it.each([
    ['without accepting the terms', { acceptTerms: false }, 'acceptTerms'],
    ['with a short password', { password: 'kratka' }, 'password'],
    ['with a password that is guessed first', { password: 'Lozinka 123' }, 'password'],
    ['with an invalid address', { email: 'nije-adresa' }, 'email'],
    ['as an administrator', { accountType: 'ADMIN' }, 'accountType'],
    ['when a program filled in the hidden field', { trap: 'x' }, 'trap'],
  ])('is refused %s', async (_name, overrides, path) => {
    const error = await app.client().failing('POST', '/auth/register', registration(overrides));
    expect(error.status).toBe(400);
    expect(error.errors?.map((detail) => detail.path)).toContain(path);
  });

  it('ignores roles and verification sent by the client', async () => {
    const user = await app.client().post<SessionUser>('/auth/register', {
      ...registration(),
      roles: ['ADMIN'],
      emailVerifiedAt: '2020-01-01T00:00:00Z',
    });
    expect(user.roles).toEqual(['FAMILY']);
    expect(user.emailVerified).toBe(false);
  });

  it('refuses an address that is already used, also for two requests at once', async () => {
    const data = registration();
    const results = await Promise.all(
      [1, 2, 3].map(() => app.client().request('POST', '/auth/register', { body: data })),
    );
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
  });
});

describe('e-mail verification', () => {
  it('accepts a link, also if it is pressed twice or a mail program was faster', async () => {
    const { client, user } = await scenario.signUp('FAMILY', { verified: false });
    const token = await app.tokenFor(user.email, '/potvrda-adrese');
    // The link is often opened on another device, where nobody is signed in.
    const press = () => app.client().post('/auth/verify-email', { token });
    await Promise.all([press(), press(), press()]);
    expect((await client.get<SessionUser>('/auth/me')).emailVerified).toBe(true);
    await press();
  });

  it('stores only the hash of the token', async () => {
    const { user } = await scenario.signUp('FAMILY', { verified: false });
    const token = await app.tokenFor(user.email, '/potvrda-adrese');
    const stored = await app.prisma.userToken.findFirstOrThrow({ where: { userId: user.id } });
    expect(stored.tokenHash).not.toBe(token);
    const { payload } = await app.prisma.notification.findFirstOrThrow({
      where: { userId: user.id },
    });
    expect(payload).toEqual({});
  });

  it('refuses an expired link', async () => {
    const { user } = await scenario.signUp('FAMILY', { verified: false });
    const token = await app.tokenFor(user.email, '/potvrda-adrese');
    await app.prisma.userToken.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await app.client().failing('POST', '/auth/verify-email', { token })).status).toBe(400);
  });

  it('limits how many messages can be requested', async () => {
    const { client } = await scenario.signUp('FAMILY', { verified: false });
    await client.post('/auth/resend-verification');
    await client.post('/auth/resend-verification');
    expect((await client.failing('POST', '/auth/resend-verification')).status).toBe(429);
  });

  it('starts again after the address was corrected, and old links stop working', async () => {
    const { client, user } = await scenario.signUp('FAMILY', { verified: false });
    const oldToken = await app.tokenFor(user.email, '/potvrda-adrese');
    const email = `${randomUUID()}@example.com`;

    const wrong = await client.failing('POST', '/auth/change-email', {
      email,
      password: 'pogrešna',
    });
    expect(wrong.status).toBe(400);
    const changed = await client.post<SessionUser>('/auth/change-email', {
      email,
      password: PASSWORD,
    });
    expect(changed).toMatchObject({ email, emailVerified: false });
    expect((await client.failing('POST', '/auth/verify-email', { token: oldToken })).status).toBe(
      400,
    );
    await client.post('/auth/verify-email', {
      token: await app.tokenFor(email, '/potvrda-adrese'),
    });
    expect((await client.get<SessionUser>('/auth/me')).emailVerified).toBe(true);
  });
});

describe('signing in', () => {
  it('answers the same for a wrong password and for an unknown address', async () => {
    const { user } = await scenario.signUp();
    const wrong = await app
      .client()
      .failing('POST', '/auth/login', { email: user.email, password: 'pogrešna lozinka' });
    const unknown = await app
      .client()
      .failing('POST', '/auth/login', { email: 'niko@example.com', password: 'pogrešna lozinka' });
    expect(wrong.status).toBe(401);
    expect({ ...wrong, requestId: '' }).toEqual({ ...unknown, requestId: '' });
  });

  it('locks the account for a while after repeated failures', async () => {
    const { user } = await scenario.signUp();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await app.client().failing('POST', '/auth/login', { email: user.email, password: 'x' });
    }
    const correct = { email: user.email, password: PASSWORD };
    expect((await app.client().failing('POST', '/auth/login', correct)).code).toBe('LOGIN_FAILED');

    await app.prisma.user.update({
      where: { id: user.id },
      data: { lockedUntil: new Date(Date.now() - 1000) },
    });
    await app.client().post<SessionUser>('/auth/login', correct);
    const { failedLoginCount } = await app.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(failedLoginCount).toBe(0);
  });

  it('limits attempts from one address', async () => {
    const visitor = app.client();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 22; attempt += 1) {
      const body = { email: `${attempt}@example.com`, password: 'x' };
      statuses.push((await visitor.failing('POST', '/auth/login', body)).status);
    }
    expect(statuses.slice(0, 20).every((status) => status === 401)).toBe(true);
    expect(statuses.slice(20)).toEqual([429, 429]);
  });

  it('sends cookies that scripts and other sites cannot use', async () => {
    const { user } = await scenario.signUp();
    const { headers } = await app.client().request('POST', '/auth/login', {
      body: { email: user.email, password: PASSWORD },
    });
    const cookies = headers.getSetCookie();
    const access = cookies.find((cookie) => cookie.startsWith('ob_access='));
    const refresh = cookies.find((cookie) => cookie.startsWith('ob_refresh='));
    const csrf = cookies.find((cookie) => cookie.startsWith('ob_csrf='));
    expect(access).toMatch(/Path=\/api;.*HttpOnly.*SameSite=Lax/);
    expect(refresh).toMatch(/Path=\/api\/v1\/auth;.*HttpOnly.*SameSite=Lax/);
    expect(csrf).not.toMatch(/HttpOnly/);
  });
});

describe('sessions', () => {
  it('rotates the refresh token', async () => {
    const { client } = await scenario.signUp();
    const before = client.cookies.get('ob_refresh');
    await client.post('/auth/refresh');
    expect(client.cookies.get('ob_refresh')).not.toBe(before);
    await client.get('/auth/me');
  });

  it('forgives a second use of the old token shortly after, as happens with two open tabs', async () => {
    const { client } = await scenario.signUp();
    const old = client.cookies.get('ob_refresh') ?? '';
    await client.post('/auth/refresh');
    const current = client.cookies.get('ob_refresh');

    client.cookies.set('ob_refresh', old);
    await client.post('/auth/refresh');
    await client.get('/auth/me');
    client.cookies.set('ob_refresh', current ?? '');
    await client.post('/auth/refresh');
  });

  it('ends the session when a used token comes back later', async () => {
    const { client, user } = await scenario.signUp();
    const stolen = client.cookies.get('ob_refresh') ?? '';
    await client.post('/auth/refresh');
    await app.prisma.session.updateMany({
      where: { userId: user.id },
      data: { rotatedAt: new Date(Date.now() - 60_000) },
    });

    const thief = app.client();
    thief.cookies.set('ob_refresh', stolen);
    thief.cookies.set('ob_csrf', client.cookies.get('ob_csrf') ?? '');
    expect((await thief.failing('POST', '/auth/refresh')).status).toBe(401);
    // The owner is signed out, too. There is no way to tell who of the two is the thief.
    expect((await client.failing('GET', '/auth/me')).status).toBe(401);
  });

  it('ends at once after signing out, although the access token has not expired', async () => {
    const { client } = await scenario.signUp();
    const access = client.cookies.get('ob_access') ?? '';
    await client.post('/auth/logout');
    expect(client.cookies.size).toBe(0);

    client.cookies.set('ob_access', access);
    expect((await client.failing('GET', '/auth/me')).status).toBe(401);
  });

  it('can be listed and ended on another device', async () => {
    const { client, user } = await scenario.signUp();
    const phone = app.client();
    await phone.post('/auth/login', { email: user.email, password: PASSWORD });

    const sessions = await client.get<SessionInfo[]>('/auth/sessions');
    expect(sessions).toHaveLength(2);
    const other = sessions.find((session) => !session.current);
    await client.delete(`/auth/sessions/${other?.id}`);
    expect((await phone.failing('GET', '/auth/me')).status).toBe(401);
    await client.get('/auth/me');
  });

  it('can be ended on all other devices at once, without touching anybody else', async () => {
    const { client, user } = await scenario.signUp();
    const { client: stranger } = await scenario.signUp();
    const others = [app.client(), app.client()];
    for (const device of others) {
      await device.post('/auth/login', { email: user.email, password: PASSWORD });
    }

    await client.delete('/auth/sessions');
    for (const device of others) {
      expect((await device.failing('GET', '/auth/me')).status).toBe(401);
    }
    expect(await client.get<SessionInfo[]>('/auth/sessions')).toHaveLength(1);
    await stranger.get('/auth/me');
  });

  it('of somebody else cannot be ended', async () => {
    const { client } = await scenario.signUp();
    const { user: other, client: otherClient } = await scenario.signUp();
    const { id } = await app.prisma.session.findFirstOrThrow({ where: { userId: other.id } });
    expect((await client.failing('DELETE', `/auth/sessions/${id}`)).status).toBe(404);
    await otherClient.get('/auth/me');
  });

  it('ignores a token with a changed payload', async () => {
    const { client } = await scenario.signUp();
    const { user: victim } = await scenario.signUp();
    const [header, , signature] = (client.cookies.get('ob_access') ?? '').split('.');
    const payload = Buffer.from(
      JSON.stringify({ sub: victim.id, sid: randomUUID(), iss: 'obnovimo', exp: 4_000_000_000 }),
    ).toString('base64url');
    client.cookies.set('ob_access', `${header}.${payload}.${signature}`);
    expect((await client.failing('GET', '/auth/me')).status).toBe(401);
  });
});

describe('passwords', () => {
  it('can be reset once with the link, which signs out everybody', async () => {
    const { client, user } = await scenario.signUp();
    await app.client().post('/auth/forgot-password', { email: user.email });
    const token = await app.tokenFor(user.email, '/nova-lozinka');
    const password = 'sasvim nova lozinka';
    await app.client().post('/auth/reset-password', { token, password });

    expect((await client.failing('GET', '/auth/me')).status).toBe(401);
    expect(
      (await app.client().failing('POST', '/auth/login', { email: user.email, password: PASSWORD }))
        .status,
    ).toBe(401);
    await app.client().post('/auth/login', { email: user.email, password });
    expect(
      (await app.client().failing('POST', '/auth/reset-password', { token, password })).code,
    ).toBe('INVALID_TOKEN');
    expect((await app.mailFor(user.email)).at(-1)?.subject).toMatch(/lozink/i);
  });

  it('gives no hint about whether an account exists', async () => {
    const { status, body } = await app
      .client()
      .request('POST', '/auth/forgot-password', { body: { email: 'niko@example.com' } });
    expect(status).toBe(204);
    expect(body).toBeUndefined();
    expect(await app.mailFor('niko@example.com')).toHaveLength(0);
  });

  it('can be changed by somebody who knows the old one', async () => {
    const { client, user } = await scenario.signUp();
    const other = app.client();
    await other.post('/auth/login', { email: user.email, password: PASSWORD });

    const wrong = await client.failing('POST', '/auth/change-password', {
      currentPassword: 'nije ta',
      password: 'sasvim nova lozinka',
    });
    expect(wrong.errors?.[0]?.path).toBe('currentPassword');
    await client.post('/auth/change-password', {
      currentPassword: PASSWORD,
      password: 'sasvim nova lozinka',
    });
    await client.get('/auth/me');
    expect((await other.failing('GET', '/auth/me')).status).toBe(401);
  });
});

describe('cross-site request forgery', () => {
  it('is stopped by the origin check', async () => {
    const { client } = await scenario.signUp();
    const { status, body } = await client.request('POST', '/auth/logout', {
      headers: { Origin: 'https://zlonamerno.example' },
    });
    expect(status).toBe(403);
    expect(body).toMatchObject({ code: 'CSRF_FAILED' });
    await client.get('/auth/me');
  });

  it('is stopped by the token when a browser sends no origin', async () => {
    const { client } = await scenario.signUp();
    for (const token of ['', 'izmišljen.token']) {
      const response = await fetch(`${app.url}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: [...client.cookies].map(([name, value]) => `${name}=${value}`).join('; '),
          ...(token ? { 'X-CSRF-Token': encodeURIComponent(token) } : {}),
        },
      });
      expect(response.status).toBe(403);
    }
  });

  it('cannot use the token of another session', async () => {
    const { client } = await scenario.signUp();
    const { client: attacker } = await scenario.signUp();
    client.cookies.set('ob_csrf', attacker.cookies.get('ob_csrf') ?? '');
    expect((await client.failing('POST', '/auth/logout')).code).toBe('CSRF_FAILED');
  });

  it('cannot use an HTML form, because only JSON is read', async () => {
    const response = await fetch(`${app.url}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Origin: 'http://localhost:3000',
      },
      body: 'email=a@example.com&password=x',
    });
    expect(response.status).toBe(400);
  });
});
