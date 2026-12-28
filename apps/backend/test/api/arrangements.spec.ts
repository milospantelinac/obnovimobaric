import type { DirectoryRequirement, ProjectDetail, PublicRequirement } from '@obnovimo/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app.js';
import type { Client } from '../support/client.js';
import { Scenario } from '../support/scenario.js';

let app: TestApp;
let scenario: Scenario;
let admin: Client;

beforeAll(async () => {
  app = await startApp();
  scenario = new Scenario(app);
  admin = (await scenario.admin()).client;
});
afterAll(() => app.close());

type Family = Awaited<ReturnType<Scenario['published']>>;

async function shown({ project }: Family, id: string): Promise<PublicRequirement | undefined> {
  const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
  return page.requirements.find((need) => need.id === id);
}

/** Leaves an offer and lets the family answer it. */
async function offer(family: Family, needId: string, quantity: number | null, action?: string) {
  await app
    .client()
    .post(`/requirements/${needId}/offers`, scenario.offer({ quantity: quantity ?? undefined }));
  const offers = await scenario.offers(family.owner, family.project.id);
  const newest = offers.find(({ status }) => status === 'SUBMITTED');
  if (action) await family.owner.post(`/offers/${newest?.id}/respond`, { action });
  return newest!;
}

describe('"Dogovoreno"', () => {
  it('appears when the family accepts an offer, for the amount that was offered', async () => {
    const family = await scenario.published(admin);
    const { id } = family.material;
    await offer(family, id, 4);
    expect(await shown(family, id)).toMatchObject({ arrangement: 'NONE', arrangedQuantity: null });

    const [waiting] = await scenario.offers(family.owner, family.project.id);
    await family.owner.post(`/offers/${waiting?.id}/respond`, { action: 'ACCEPT' });
    expect(await shown(family, id)).toMatchObject({
      arrangement: 'PARTIAL',
      arrangedQuantity: 4,
      remainingQuantity: 10,
      status: 'OPEN',
    });

    await offer(family, id, 6, 'ACCEPT');
    expect(await shown(family, id)).toMatchObject({ arrangement: 'FULL' });
  });

  it('counts only what is still to come', async () => {
    const family = await scenario.published(admin);
    const { id } = family.material;
    const accepted = await offer(family, id, 6, 'ACCEPT');
    await family.owner.post(
      `/requirements/${id}/contributions`,
      scenario.delivery(4, { offerId: accepted.id }),
    );
    // Four of six are here. Two are promised, and four more nobody has promised.
    expect(await shown(family, id)).toMatchObject({
      remainingQuantity: 6,
      arrangement: 'PARTIAL',
      arrangedQuantity: 2,
    });
  });

  it('doesn’t invent an amount that nobody named', async () => {
    const family = await scenario.published(admin);
    await offer(family, family.material.id, null, 'ACCEPT');
    expect(await shown(family, family.material.id)).toMatchObject({
      arrangement: 'PARTIAL',
      arrangedQuantity: null,
    });
    await offer(family, family.service.id, null, 'ACCEPT');
    expect(await shown(family, family.service.id)).toMatchObject({ arrangement: 'FULL' });
  });

  it('disappears when the donor gives up', async () => {
    const family = await scenario.published(admin);
    const { id } = family.service;
    const accepted = await offer(family, id, null, 'ACCEPT');
    await family.owner.post(`/offers/${accepted.id}/respond`, { action: 'DECLINE' });
    expect(await shown(family, id)).toMatchObject({ arrangement: 'NONE' });
  });

  it('can be set by the family, and goes away with the next delivery', async () => {
    const family = await scenario.published(admin);
    const { id } = family.material;
    const before = await shown(family, id);
    expect(
      await family.owner.post(`/requirements/${id}/arrangement`, { arranged: true }),
    ).toMatchObject({ markedArranged: true, arrangement: 'FULL', confirmedQuantity: 0 });
    const after = await shown(family, id);
    expect(after).toMatchObject({ arrangement: 'FULL', status: 'OPEN' });
    expect(before).not.toHaveProperty('markedArranged');
    expect(after).not.toHaveProperty('markedArranged');

    await family.owner.post(`/requirements/${id}/contributions`, scenario.delivery(3));
    expect(await shown(family, id)).toMatchObject({ arrangement: 'NONE', remainingQuantity: 7 });

    await family.owner.post(`/requirements/${id}/arrangement`, { arranged: true });
    await family.owner.post(`/requirements/${id}/arrangement`, { arranged: false });
    expect(await shown(family, id)).toMatchObject({ arrangement: 'NONE' });
  });

  it('is only for the family’s own open needs, and isn’t a change to review', async () => {
    const family = await scenario.published(admin);
    const { id } = family.material;
    const stranger = (await scenario.signUp()).client;
    const body = { arranged: true };
    expect((await stranger.failing('POST', `/requirements/${id}/arrangement`, body)).status).toBe(
      404,
    );
    expect(
      (await app.client().failing('POST', `/requirements/${id}/arrangement`, body)).status,
    ).toBe(401);

    await family.owner.post(`/requirements/${id}/arrangement`, body);
    const row = await app.prisma.reconstructionProject.findUniqueOrThrow({
      where: { id: family.project.id },
    });
    expect(row.contentChangedAt?.getTime() ?? 0).toBeLessThanOrEqual(row.reviewedAt!.getTime());

    await family.owner.post(`/requirements/${id}/cancel`);
    expect((await family.owner.failing('POST', `/requirements/${id}/arrangement`, body)).code).toBe(
      'REQUIREMENT_CLOSED',
    );
  });
});

describe('the list for companies', () => {
  it('has every open need of public projects, and nothing private', async () => {
    const family = await scenario.published(admin);
    const hidden = await scenario.published(admin);
    await hidden.owner.post(`/projects/${hidden.project.id}/transition`, { action: 'UNPUBLISH' });

    const list = await app.client().get<DirectoryRequirement[]>('/requirements/all');
    const ids = list.map(({ id }) => id);
    expect(ids).toEqual(expect.arrayContaining([family.material.id, family.service.id]));
    expect(ids).not.toContain(hidden.material.id);
    expect(JSON.stringify(list)).not.toMatch(/@example\.com|"phone"|displayName/);
  });

  it('can be opened in Excel', async () => {
    const response = await fetch(`${app.url}/api/v1/requirements/export.xlsx`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('spreadsheetml.sheet');
    expect(response.headers.get('content-disposition')).toContain('potrebe-porodica.xlsx');
    const file = Buffer.from(await response.arrayBuffer());
    expect(file.subarray(0, 4).toString('latin1')).toBe('PK\x03\x04');
    expect(file.toString('utf8')).toContain('PVC prozori');
  });
});

describe('one offer for several needs', () => {
  const form = (items: { requirementId: string; quantity?: number }[]) => ({
    ...scenario.offer({ email: 'firma@example.com' }),
    quantity: undefined,
    items,
  });

  it('reaches each family once, and the company once', async () => {
    const one = await scenario.published(admin);
    const two = await scenario.published(admin);
    const { client: company, user } = await scenario.signUp();
    const items = [
      { requirementId: two.material.id, quantity: 5 },
      { requirementId: one.material.id, quantity: 10 },
      { requirementId: one.service.id },
    ];
    expect(await company.post('/offers/bulk', form(items))).toEqual({
      sent: 3,
      projectCount: 2,
      skipped: [],
    });

    const offers = await scenario.offers(one.owner, one.project.id);
    expect(offers.map(({ quantity }) => quantity).sort()).toEqual([10, null].sort());
    const toOne = (await app.mailFor(one.user.email)).filter(({ text }) => text.includes('Petar'));
    expect(toOne).toHaveLength(1);
    expect(toOne[0]?.text).toContain('- PVC prozori (10 komada)');
    expect(toOne[0]?.text).toContain('- Ugradnja prozora');
    const toTwo = (await app.mailFor(two.user.email)).filter(({ text }) => text.includes('Petar'));
    expect(toTwo).toHaveLength(1);
    expect((await app.mailFor(user.email)).at(-1)?.subject).toContain('prosleđena porodicama');

    // Again: nothing is sent twice.
    expect((await company.failing('POST', '/offers/bulk', form(items))).code).toBe(
      'NOTHING_TO_OFFER',
    );
  });

  it('leaves out what was closed in the meantime', async () => {
    const family = await scenario.published(admin);
    await family.owner.post(`/requirements/${family.service.id}/cancel`);
    const { client } = await scenario.signUp();
    expect(
      await client.post(
        '/offers/bulk',
        form([
          { requirementId: family.service.id },
          { requirementId: family.material.id, quantity: 1 },
        ]),
      ),
    ).toEqual({ sent: 1, projectCount: 1, skipped: ['Ugradnja prozora'] });
  });

  it('sends nothing at all if an amount is wrong', async () => {
    const family = await scenario.published(admin);
    const other = await scenario.published(admin);
    const { client } = await scenario.signUp();
    const error = await client.failing(
      'POST',
      '/offers/bulk',
      form([
        { requirementId: family.material.id, quantity: 2 },
        { requirementId: other.material.id, quantity: 1.5 },
      ]),
    );
    expect(error.errors?.map(({ path }) => path)).toEqual(['items.1.quantity']);
    expect(await scenario.offers(family.owner, family.project.id)).toEqual([]);
  });

  it('needs an account with a confirmed address', async () => {
    const family = await scenario.published(admin);
    const body = form([{ requirementId: family.material.id, quantity: 1 }]);
    expect((await app.client().failing('POST', '/offers/bulk', body)).status).toBe(401);
    const { client } = await scenario.signUp('DONOR', { verified: false });
    expect((await client.failing('POST', '/offers/bulk', body)).status).toBe(403);
  });
});
