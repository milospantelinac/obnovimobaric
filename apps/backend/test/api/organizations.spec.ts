import type {
  AdminOrganization,
  OrganizationCard,
  OwnOrganization,
  Paginated,
  ProjectDetail,
  PublicOrganization,
} from '@obnovimo/shared';
import type { OrganizationInput } from '@obnovimo/shared/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app.js';
import type { Client } from '../support/client.js';
import { photograph, Scenario } from '../support/scenario.js';

let app: TestApp;
let scenario: Scenario;
let admin: Client;

beforeAll(async () => {
  app = await startApp();
  scenario = new Scenario(app);
  admin = (await scenario.admin()).client;
});
afterAll(() => app.close());

let number = 0;
const profile = (overrides: Partial<OrganizationInput> = {}): OrganizationInput => {
  number += 1;
  return {
    name: `Stolarija Test ${number}`,
    website: 'https://stolarija.example.com',
    businessActivity: 'Izrada i ugradnja stolarije',
    description: 'Porodična radionica iz okoline.',
    assistanceTypes: ['MATERIAL', 'CRAFT'],
    contactPhone: '060 000 050',
    contactEmail: 'kontakt@example.com',
    contactPublic: false,
    recognitionConsent: true,
    ...overrides,
  };
};

const published = async (overrides: Partial<OrganizationInput> = {}) => {
  const { client, user } = await scenario.signUp('ORGANIZATION');
  const own = await client.put<OwnOrganization>('/organizations/mine', profile(overrides));
  await admin.post(`/admin/organizations/${own.id}/review`, { status: 'PUBLISHED' });
  return { client, user, own };
};

const listed = async () =>
  (await app.client().get<Paginated<OrganizationCard>>('/organizations?pageSize=50')).items.map(
    ({ slug }) => slug,
  );

describe('a profile', () => {
  it('becomes public only after a review', async () => {
    const { client, user } = await scenario.signUp('ORGANIZATION');
    expect((await client.failing('GET', '/organizations/mine')).status).toBe(404);
    const own = await client.put<OwnOrganization>('/organizations/mine', profile());
    expect(own.status).toBe('PENDING_REVIEW');
    expect((await app.client().failing('GET', `/organizations/${own.slug}`)).status).toBe(404);
    expect(await listed()).not.toContain(own.slug);

    const queue = await admin.get<Paginated<AdminOrganization>>(
      '/admin/organizations?status=pending_review&pageSize=50',
    );
    expect(queue.items.find(({ id }) => id === own.id)?.owner.email).toBe(user.email);
    await admin.post(`/admin/organizations/${own.id}/review`, { status: 'PUBLISHED' });

    const page = await app.client().get<PublicOrganization>(`/organizations/${own.slug}`);
    expect(page.name).toBe(own.name);
    expect(JSON.stringify(page)).not.toContain(user.email);
    expect(await listed()).toContain(own.slug);
  });

  it('shows its contact only if the organization wants that', async () => {
    const { client, own } = await published();
    const path = `/organizations/${own.slug}`;
    expect(await app.client().get<PublicOrganization>(path)).toMatchObject({
      contactPhone: null,
      contactEmail: null,
    });
    const changed = await client.put<OwnOrganization>('/organizations/mine', {
      ...profile(),
      name: own.name,
      contactPublic: true,
    });
    // A switch isn't new content, so it needs no review.
    expect(changed.status).toBe('PUBLISHED');
    expect(await app.client().get<PublicOrganization>(path)).toMatchObject({
      contactPhoneDisplay: '060 000 050',
      contactEmail: 'kontakt@example.com',
    });
  });

  it('goes back to review when its text or logo changes', async () => {
    const { client, own } = await published();
    const visitor = app.client();
    await client.put('/organizations/mine', {
      ...profile(),
      name: own.name,
      description: 'Najbolje cene u gradu, akcija do petka!',
    });
    expect((await visitor.failing('GET', `/organizations/${own.slug}`)).status).toBe(404);

    await admin.post(`/admin/organizations/${own.id}/review`, { status: 'PUBLISHED' });
    const withLogo = await client.upload<OwnOrganization>(
      '/organizations/mine/logo',
      await photograph(400, 400),
    );
    expect(withLogo).toMatchObject({ hasLogo: true, status: 'PENDING_REVIEW' });
    expect((await visitor.request('GET', `/organizations/${own.slug}/logo`)).status).toBe(404);
    expect((await client.request('GET', `/organizations/${own.slug}/logo`)).status).toBe(200);

    await admin.post(`/admin/organizations/${own.id}/review`, { status: 'PUBLISHED' });
    const logo = await visitor.request('GET', `/organizations/${own.slug}/logo`);
    expect(logo.headers.get('content-type')).toBe('image/webp');
    expect((await client.delete<OwnOrganization>('/organizations/mine/logo')).hasLogo).toBe(false);
  });

  it('can be hidden with a note for the owner', async () => {
    const { client, own } = await published();
    await admin.post(`/admin/organizations/${own.id}/review`, {
      status: 'HIDDEN',
      reviewNote: 'Opis je reklama.',
    });
    expect(await client.get<OwnOrganization>('/organizations/mine')).toMatchObject({
      status: 'HIDDEN',
      reviewNote: 'Opis je reklama.',
    });
    expect(await listed()).not.toContain(own.slug);
  });

  it.each([
    ['a link that is not a website', { website: 'javascript:alert(1)' }, 'website'],
    [
      'public contact without any contact',
      { contactPublic: true, contactPhone: null, contactEmail: null },
      'contactPhone',
    ],
    [
      'a bank account in the description',
      { description: 'Donacije: 160-5100123456789-12' },
      'description',
    ],
    ['no kind of help', { assistanceTypes: [] }, 'assistanceTypes'],
  ])('is refused with %s', async (_name, overrides, path) => {
    const { client } = await scenario.signUp('ORGANIZATION');
    const error = await client.failing('PUT', '/organizations/mine', profile(overrides));
    expect(error.errors?.map((detail) => detail.path)).toContain(path);
  });

  it('is not for administrators', async () => {
    expect((await admin.failing('PUT', '/organizations/mine', profile())).status).toBe(403);
  });
});

describe('recognition', () => {
  /** Returns the project page after a confirmed delivery from the organization. */
  const help = async (recognitionConsent: boolean) => {
    const organization = await published({ recognitionConsent });
    const family = await scenario.published(admin);
    await organization.client.post(
      `/requirements/${family.material.id}/offers`,
      scenario.offer({ asOrganization: true }),
    );
    const [offer] = await scenario.offers(family.owner, family.project.id);
    expect(offer?.organization?.name).toBe(organization.own.name);
    await family.owner.post(
      `/requirements/${family.material.id}/contributions`,
      scenario.delivery(2, { offerId: offer?.id }),
    );
    return { ...organization, family };
  };

  const timelineEntry = async (slug: string) => {
    const page = await app.client().get<ProjectDetail>(`/projects/${slug}`);
    return page.updates.find(({ type }) => type === 'MATERIAL_RECEIVED');
  };

  it('names an organization that agreed, once the family has confirmed the delivery', async () => {
    const { own, family } = await help(true);
    expect((await timelineEntry(family.project.slug))?.recognizedDonor).toEqual({
      name: own.name,
      slug: own.slug,
    });
    const page = await app.client().get<PublicOrganization>(`/organizations/${own.slug}`);
    expect(page.confirmedContributions).toMatchObject([
      { title: 'PVC prozori', projectSlug: family.project.slug },
    ]);

    await family.owner.post(`/projects/${family.project.id}/transition`, { action: 'UNPUBLISH' });
    const after = await app.client().get<PublicOrganization>(`/organizations/${own.slug}`);
    expect(after.confirmedContributions).toEqual([]);
  });

  it('keeps quiet about one that did not', async () => {
    const { own, family } = await help(false);
    expect((await timelineEntry(family.project.slug))?.recognizedDonor).toBeNull();
    expect(await listed()).not.toContain(own.slug);
    const page = await app.client().get<PublicOrganization>(`/organizations/${own.slug}`);
    expect(page.confirmedContributions).toEqual([]);
  });

  it('ends everywhere as soon as the consent is withdrawn', async () => {
    const { client, own, user, family } = await help(true);
    await client.put('/organizations/mine', {
      ...profile(),
      name: own.name,
      recognitionConsent: false,
    });
    expect((await timelineEntry(family.project.slug))?.recognizedDonor).toBeNull();
    expect(await listed()).not.toContain(own.slug);
    const consents = await app.prisma.consentRecord.findMany({
      where: { userId: user.id, type: 'PUBLIC_RECOGNITION' },
    });
    expect(consents.map(({ withdrawnAt }) => withdrawnAt !== null)).toEqual([true]);
  });

  it('cannot be claimed without a profile', async () => {
    const { client } = await scenario.signUp('DONOR');
    const { material } = await scenario.published(admin);
    for (const sender of [client, app.client()]) {
      const error = await sender.failing(
        'POST',
        `/requirements/${material.id}/offers`,
        scenario.offer({ asOrganization: true }),
      );
      expect(error.errors?.[0]?.path).toBe('asOrganization');
    }
  });
});
