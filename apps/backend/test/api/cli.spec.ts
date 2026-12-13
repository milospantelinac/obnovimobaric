import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAdmin, listAdmins, revokeAdmin } from '../../src/cli/admin-accounts.js';
import { insertReferenceData } from '../../src/cli/reference-data.js';
import { startApp, type TestApp } from '../support/app.js';
import { CONTACT, PASSWORD, Scenario } from '../support/scenario.js';

let app: TestApp;
let scenario: Scenario;

beforeAll(async () => {
  app = await startApp();
  scenario = new Scenario(app);
});
afterAll(() => app.close());

const ask = (password: string) => () => Promise.resolve(password);
const never = () => Promise.reject(new Error('The password should not have been asked for'));

describe('creating an administrator on the server', () => {
  it('makes an account that can sign in at once', async () => {
    const email = `${randomUUID()}@example.com`;
    expect(await listAdmins(app.prisma)).toContain('no administrators');
    await createAdmin(app.prisma, email, 'Glavni Administrator', ask(PASSWORD));
    const client = app.client();
    await client.post('/auth/login', { email, password: PASSWORD });
    await client.get('/admin/overview');
    expect(await listAdmins(app.prisma)).toContain(email);

    expect(await createAdmin(app.prisma, email, undefined, never)).toContain('already');
    await revokeAdmin(app.prisma, email);
    expect((await client.failing('GET', '/auth/me')).status).toBe(401);
    await expect(revokeAdmin(app.prisma, email)).rejects.toThrow('not an administrator');

    const actions = await app.prisma.auditLog.findMany({
      select: { action: true },
      orderBy: { id: 'asc' },
    });
    expect(actions.map(({ action }) => action)).toEqual([
      'ADMIN_CREATED_ON_SERVER',
      'ADMIN_REVOKED_ON_SERVER',
    ]);
  });

  it.each(['kratka', 'Lozinka 12345', 'administrator'])(
    'refuses the password "%s"',
    async (password) => {
      const email = `${randomUUID()}@example.com`;
      await expect(createAdmin(app.prisma, email, 'Neko Drugi', ask(password))).rejects.toThrow();
      expect(await app.prisma.user.count({ where: { email } })).toBe(0);
    },
  );

  it('gives rights to an existing account only if its address was verified', async () => {
    // Somebody has opened an account with the address of the future administrator.
    const { client: squatter, user } = await scenario.signUp('DONOR', { verified: false });
    await expect(createAdmin(app.prisma, user.email, undefined, never)).rejects.toThrow(
      'never verified',
    );
    expect((await squatter.failing('GET', '/admin/overview')).status).toBe(403);

    // The real owner of the address takes the account over, which signs the other person out.
    await app.client().post('/auth/forgot-password', { email: user.email });
    const password = 'lozinka pravog vlasnika';
    await app.client().post('/auth/reset-password', {
      token: await app.tokenFor(user.email, '/nova-lozinka'),
      password,
    });
    await createAdmin(app.prisma, user.email, undefined, never);
    expect((await squatter.failing('GET', '/admin/overview')).status).toBe(401);
    const owner = app.client();
    await owner.post('/auth/login', { email: user.email, password });
    await owner.get('/admin/overview');
  });

  it('does not let anybody review their own project', async () => {
    const { client, user } = await scenario.signUp();
    await client.post('/projects', { contact: CONTACT });
    await expect(createAdmin(app.prisma, user.email, undefined, never)).rejects.toThrow('own');

    const { client: admin } = await scenario.admin();
    expect((await admin.failing('POST', '/projects', { contact: CONTACT })).status).toBe(403);
  });
});

describe('the data every installation needs', () => {
  it('is never duplicated and never overwrites changes', async () => {
    const category = await app.prisma.requirementCategory.findFirstOrThrow();
    await app.prisma.requirementCategory.update({
      where: { id: category.id },
      data: { name: 'Novi naziv' },
    });
    const before = await app.prisma.requirementCategory.count();
    const results = await Promise.all([
      insertReferenceData(app.prisma),
      insertReferenceData(app.prisma),
    ]);
    expect(results).toEqual([
      { initiativeCreated: false, categoriesCreated: 0 },
      { initiativeCreated: false, categoriesCreated: 0 },
    ]);
    expect(await app.prisma.requirementCategory.count()).toBe(before);
    const kept = await app.prisma.requirementCategory.findUniqueOrThrow({
      where: { id: category.id },
    });
    expect(kept.name).toBe('Novi naziv');
  });
});
