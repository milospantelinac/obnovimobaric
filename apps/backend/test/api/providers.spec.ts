import type {
  AdminOverview,
  AdminProvider,
  AdminReport,
  OwnProvider,
  Paginated,
  PersonalDataExport,
  ProviderCard,
  RevealedContact,
  SessionUser,
} from '@obnovimo/shared';
import type { ProviderInput } from '@obnovimo/shared/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app.js';
import type { Client } from '../support/client.js';
import { PASSWORD, Scenario } from '../support/scenario.js';

let app: TestApp;
let scenario: Scenario;
let admin: Client;

beforeAll(async () => {
  app = await startApp();
  scenario = new Scenario(app);
  admin = (await scenario.admin()).client;
});
afterAll(() => app.close());

const offer = (overrides: Partial<ProviderInput> = {}): ProviderInput => ({
  kind: 'PERSON',
  name: 'Krovopokrivač Test',
  assistanceTypes: ['CRAFT'],
  description: 'Popravljam krovove i oluke, imam svoj alat i skelu.',
  area: 'Barič i Umka',
  phone: '060 000 061',
  contactHours: 'posle 17 časova',
  contactMethods: ['PHONE_CALL', 'VIBER'],
  publicConsent: true,
  ...overrides,
});

const published = async (overrides: Partial<ProviderInput> = {}) => {
  const { client, user } = await scenario.signUp('PROVIDER');
  const own = await client.put<OwnProvider>('/providers/mine', offer(overrides));
  await admin.post(`/admin/providers/${own.id}/review`, { status: 'PUBLISHED' });
  return { client, user, own };
};
const list = async (query = '') =>
  (await app.client().get<Paginated<ProviderCard>>(`/providers${query}`)).items;
const isListed = async (id: string) => (await list('?pageSize=50')).some((item) => item.id === id);

describe('an offer of help', () => {
  it('is on the list only after a review, and the number only when asked for', async () => {
    const { client, user } = await scenario.signUp('PROVIDER');
    expect(user.roles).toEqual(['PROVIDER']);
    expect((await client.failing('GET', '/providers/mine')).status).toBe(404);

    const before = (await admin.get<AdminOverview>('/admin/overview')).pendingProviders;
    const own = await client.put<OwnProvider>('/providers/mine', offer());
    expect(own).toMatchObject({ status: 'PENDING_REVIEW', isActive: true, phone: '+38160000061' });
    expect((await admin.get<AdminOverview>('/admin/overview')).pendingProviders).toBe(before + 1);
    expect(await isListed(own.id)).toBe(false);
    const visitor = app.client();
    for (const [method, path] of [
      ['GET', `/providers/${own.id}`],
      ['POST', `/providers/${own.id}/contact/reveal`],
    ] as const) {
      expect((await visitor.failing(method, path)).status).toBe(404);
    }

    const queue = await admin.get<Paginated<AdminProvider>>(
      '/admin/providers?status=pending_review',
    );
    expect(queue.items.find(({ id }) => id === own.id)?.owner.email).toBe(user.email);
    await admin.post(`/admin/providers/${own.id}/review`, { status: 'PUBLISHED' });

    expect(JSON.stringify(await list('?pageSize=50'))).not.toMatch(/60 ?000 ?061/);
    const contact = await visitor.post<RevealedContact>(`/providers/${own.id}/contact/reveal`);
    expect(contact).toMatchObject({ phone: '+38160000061', phoneDisplay: '060 000 061' });
  });

  it('is reviewed again when its text or number changes, but not for other changes', async () => {
    const { client, own } = await published();
    const more = await client.put<OwnProvider>(
      '/providers/mine',
      offer({ assistanceTypes: ['CRAFT', 'VOLUNTEER'] }),
    );
    expect(more.status).toBe('PUBLISHED');
    const changed = await client.put<OwnProvider>(
      '/providers/mine',
      offer({ phone: '060 000 062' }),
    );
    expect(changed.status).toBe('PENDING_REVIEW');
    expect(await isListed(own.id)).toBe(false);
  });

  it('can take a break and can be deleted', async () => {
    const { client, user, own } = await published();
    await client.patch('/providers/mine', { isActive: false });
    expect(await isListed(own.id)).toBe(false);
    await client.patch('/providers/mine', { isActive: true });
    expect(await isListed(own.id)).toBe(true);

    await client.delete('/providers/mine');
    expect(await isListed(own.id)).toBe(false);
    expect((await client.failing('GET', '/providers/mine')).status).toBe(404);
    const consents = await app.prisma.consentRecord.findMany({
      where: { userId: user.id, type: 'PUBLIC_PROVIDER' },
    });
    expect(consents).toHaveLength(1);
    expect(consents[0]?.withdrawnAt).not.toBeNull();
  });

  it('needs a consent and a text without prices paid to an account or hidden contacts', async () => {
    const { client } = await scenario.signUp('PROVIDER');
    const refused = async (overrides: object) =>
      (await client.failing('PUT', '/providers/mine', { ...offer(), ...overrides })).status;
    expect(await refused({ publicConsent: false })).toBe(400);
    expect(await refused({ phone: '' })).toBe(400);
    expect(await refused({ description: 'Zovite me na 060 123 4567, radim krovove.' })).toBe(400);
  });

  it('gives its role to a donor, but not to an administrator', async () => {
    const { client } = await scenario.signUp('DONOR');
    await client.put('/providers/mine', offer());
    expect((await client.get<SessionUser>('/auth/me')).roles).toEqual(['DONOR', 'PROVIDER']);
    expect((await admin.failing('PUT', '/providers/mine', offer())).status).toBe(403);
  });

  it('leaves the list with the account and is part of the exported data', async () => {
    const { client, own } = await published();
    const data = await client.get<PersonalDataExport>('/users/me/export');
    expect(data.provider?.id).toBe(own.id);

    await client.post('/users/me/deletion', { password: PASSWORD });
    expect(await isListed(own.id)).toBe(false);
    // Not by itself: the number is public again only when its owner says so.
    await client.delete('/users/me/deletion');
    expect(await isListed(own.id)).toBe(false);
    await client.patch('/providers/mine', { isActive: true });
    expect(await isListed(own.id)).toBe(true);
  });

  it('can be reported', async () => {
    const { own } = await published();
    await app.client().post('/reports', {
      providerId: own.id,
      reason: 'MONEY_REQUEST',
      description: 'Posle poziva je tražio da platim unapred.',
    });
    const { items } = await admin.get<Paginated<AdminReport>>('/admin/reports');
    expect(items[0]?.provider).toEqual({ id: own.id, name: own.name });
  });
});

describe('the list', () => {
  it('can be searched and filtered, in alphabetical order', async () => {
    await published({ name: 'Zidar Žarko', description: 'Zidanje i malterisanje po dogovoru.' });
    await published({
      kind: 'COMPANY',
      name: 'Autoprevoz Ada',
      assistanceTypes: ['TRANSPORT', 'MACHINERY'],
      description: 'Kamion sa kranom i prevoz šljunka.',
      area: 'Šabac',
    });
    const names = async (query: string) => (await list(query)).map(({ name }) => name);
    expect(await names('?type=transport')).toEqual(['Autoprevoz Ada']);
    expect(await names('?q=zarko')).toEqual(['Zidar Žarko']);
    expect(await names('?q=шабац+sljunka')).toEqual(['Autoprevoz Ada']);
    expect(await names('?q=nepostojeci')).toEqual([]);
    const all = await names('?pageSize=50');
    expect(all.indexOf('Autoprevoz Ada')).toBeLessThan(all.indexOf('Zidar Žarko'));
  });
});
