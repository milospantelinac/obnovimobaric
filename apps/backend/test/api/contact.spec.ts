import type {
  OwnerProject,
  Paginated,
  ProjectCard,
  ProjectDetail,
  RevealedContact,
  UserProfile,
} from '@obnovimo/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app.js';
import type { Client } from '../support/client.js';
import { CONTACT, PHONE, Scenario } from '../support/scenario.js';

let app: TestApp;
let scenario: Scenario;
let admin: Client;

beforeAll(async () => {
  app = await startApp({ PHONE_REVEALS_PER_HOUR: '5' });
  scenario = new Scenario(app);
  admin = (await scenario.admin()).client;
});
afterAll(() => app.close());

/** Any way of writing the number from CONTACT. */
const NUMBER = /60[\s/-]?000[\s/-]?001/;

describe('a phone number published with consent', () => {
  it('is given only on request, with the preferred way of contact', async () => {
    const { project } = await scenario.published(admin);
    const contact = await app
      .client()
      .post<RevealedContact>(
        `/projects/${project.slug}/contact/reveal`.replace(project.slug, project.id),
      );
    expect(contact).toEqual({
      displayName: 'Porodica Test',
      phone: PHONE,
      phoneDisplay: '060 000 001',
      preferredHours: 'posle 16 časova',
      preferredMethods: ['PHONE_CALL', 'VIBER'],
    });
  });

  it('appears in no other public response', async () => {
    const { project, user } = await scenario.published(admin);
    const visitor = app.client();
    const page = await visitor.get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.contact.hasPublicPhone).toBe(true);

    const responses = [
      page,
      await visitor.get<Paginated<ProjectCard>>('/projects?pageSize=50'),
      await visitor.get('/requirements/materials?pageSize=50'),
      await visitor.get('/requirements/services?pageSize=50'),
      await visitor.get('/projects/sitemap'),
      await visitor.get(`/projects/${project.id}/updates`),
    ].map((response) => JSON.stringify(response));
    for (const response of responses) {
      expect(response).not.toMatch(NUMBER);
      expect(response).not.toContain(user.email);
      expect(response).not.toContain(user.id);
    }
  });

  it('is recorded with the version of the consent', async () => {
    const { project, user } = await scenario.published(admin);
    const consent = await app.prisma.consentRecord.findFirstOrThrow({
      where: { projectId: project.id, type: 'PUBLIC_PHONE' },
    });
    expect(consent).toMatchObject({ userId: user.id, withdrawnAt: null });
    expect(consent.version).toBeTruthy();
  });

  it('cannot be collected quickly', async () => {
    const { project } = await scenario.published(admin);
    const visitor = app.client();
    for (let index = 0; index < 5; index += 1) {
      await visitor.post(`/projects/${project.id}/contact/reveal`);
    }
    const refused = await visitor.request('POST', `/projects/${project.id}/contact/reveal`);
    expect(refused.status).toBe(429);
    // Somebody else isn't affected.
    await app.client().post(`/projects/${project.id}/contact/reveal`);
  });

  it('never ends up in a cache', async () => {
    const { project } = await scenario.published(admin);
    const reveal = await app.client().request('POST', `/projects/${project.id}/contact/reveal`);
    const page = await app.client().request('GET', `/projects/${project.slug}`);
    expect(reveal.headers.get('cache-control')).toBe('no-store');
    expect(page.headers.get('cache-control')).toBe('no-store');
    expect(page.headers.get('etag')).toBeNull();
  });
});

describe('without consent', () => {
  it('the number stays in the private profile and cannot be revealed', async () => {
    const { owner, project } = await scenario.published(admin, {
      contact: { publishPhone: false },
    });
    const visitor = app.client();
    const page = await visitor.get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.contact).toMatchObject({ hasPublicPhone: false, displayName: 'Porodica Test' });
    expect((await visitor.failing('POST', `/projects/${project.id}/contact/reveal`)).status).toBe(
      404,
    );

    const row = await app.prisma.projectContact.findUniqueOrThrow({
      where: { projectId: project.id },
    });
    expect(row.phone).toBeNull();
    expect((await owner.get<UserProfile>('/users/me')).phone).toBe(PHONE);
  });

  it('the database itself refuses a public number', async () => {
    const { project } = await scenario.published(admin, { contact: { publishPhone: false } });
    await expect(
      app.prisma.projectContact.update({
        where: { projectId: project.id },
        data: { phone: PHONE, isPublic: true },
      }),
    ).rejects.toThrow();
  });
});

describe('withdrawing consent', () => {
  it('deletes the public number immediately', async () => {
    const { owner, project } = await scenario.published(admin);
    const visitor = app.client();
    await visitor.post(`/projects/${project.id}/contact/reveal`);

    const changed = await owner.delete<OwnerProject>(`/projects/${project.id}/contact/phone`);
    expect(changed.contact).toMatchObject({ phone: null, isPublic: false, consentedAt: null });

    expect((await visitor.failing('POST', `/projects/${project.id}/contact/reveal`)).status).toBe(
      404,
    );
    const page = await visitor.get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.contact.hasPublicPhone).toBe(false);
    const row = await app.prisma.projectContact.findUniqueOrThrow({
      where: { projectId: project.id },
    });
    expect(row.phone).toBeNull();
    const consents = await app.prisma.consentRecord.findMany({
      where: { projectId: project.id, type: 'PUBLIC_PHONE' },
    });
    expect(consents).toHaveLength(1);
    expect(consents[0]?.withdrawnAt).not.toBeNull();
  });

  it('works in every phase, also while the project waits for a review', async () => {
    const { client: owner } = await scenario.signUp();
    const { id } = await scenario.draft(owner);
    await scenario.submit(owner, id);
    await owner.delete(`/projects/${id}/contact/phone`);
    await scenario.approve(admin, id);
    expect((await app.client().failing('POST', `/projects/${id}/contact/reveal`)).status).toBe(404);
  });

  it('is asked for again when the number changes', async () => {
    const { owner, project } = await scenario.published(admin);
    await owner.put(`/projects/${project.id}/contact`, { ...CONTACT, phone: '060 000 002' });
    const consents = await app.prisma.consentRecord.findMany({
      where: { projectId: project.id, type: 'PUBLIC_PHONE' },
      orderBy: { grantedAt: 'asc' },
    });
    expect(consents.map(({ withdrawnAt }) => withdrawnAt === null)).toEqual([false, true]);
  });

  it('can also be done by an administrator, who cannot publish a number', async () => {
    const { owner, project, user } = await scenario.published(admin);
    const reason = 'Porodica nas je pozvala i zamolila da uklonimo broj.';
    await admin.post(`/admin/projects/${project.id}/remove-contact`, { reason });
    expect(
      (await app.client().failing('POST', `/projects/${project.id}/contact/reveal`)).status,
    ).toBe(404);
    expect(
      (await owner.get<OwnerProject>(`/projects/${project.id}/manage`)).moderation[0],
    ).toMatchObject({ action: 'CONTACT_REMOVED', reason });
    expect((await app.mailFor(user.email)).at(-1)?.text).toContain(reason);
    expect((await admin.failing('PUT', `/projects/${project.id}/contact`, CONTACT)).status).toBe(
      404,
    );
  });
});
