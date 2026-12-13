import type {
  CategorySummary,
  DirectoryRequirement,
  OwnerProject,
  OwnerRequirement,
  Paginated,
  ProjectCard,
  ProjectDetail,
} from '@obnovimo/shared';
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

describe('what a family may ask for', () => {
  let owner: Client;
  let projectId: string;

  beforeAll(async () => {
    owner = (await scenario.signUp()).client;
    projectId = (await scenario.draft(owner, { needs: false })).id;
  });

  const tryMaterial = async (overrides: Record<string, unknown>) =>
    owner.request('POST', `/projects/${projectId}/requirements`, {
      body: {
        type: 'MATERIAL',
        categoryId: await scenario.category('crep'),
        title: 'Crep',
        requiredQuantity: 10,
        unit: 'PIECE',
        condition: 'NEW_ONLY',
        priority: 'NORMAL',
        ...overrides,
      },
    });

  it.each([
    ['half a window', { requiredQuantity: 2.5 }],
    ['nothing', { requiredQuantity: 0 }],
    ['less than nothing', { requiredQuantity: -3 }],
    ['a number written as text', { requiredQuantity: '10' }],
    ['more than anybody could need', { requiredQuantity: 1e12 }],
    ['too many decimals', { requiredQuantity: 1.00001, unit: 'SQUARE_METER' }],
    ['an unknown unit', { unit: 'KILOMETER' }],
  ])('not %s', async (_name, overrides) => {
    expect((await tryMaterial(overrides)).status).toBe(400);
  });

  it('decimals where the unit allows them', async () => {
    const { status, body } = await tryMaterial({ requiredQuantity: 12.75, unit: 'SQUARE_METER' });
    expect(status).toBe(201);
    expect(body).toMatchObject({ requiredQuantity: 12.75, remainingQuantity: 12.75 });
  });

  it('not a material from the list of services', async () => {
    const { status } = await tryMaterial({
      categoryId: await scenario.category('molerski-radovi'),
    });
    expect(status).toBe(400);
  });

  it('something of its own, under "other materials"', async () => {
    const { status } = await tryMaterial({
      categoryId: await scenario.category('ostali-materijal'),
      title: 'Bakarni oluci',
      unit: 'METER',
      requiredQuantity: 8.5,
    });
    expect(status).toBe(201);
  });

  it('"urgent" only with a stated reason, and only as a request', async () => {
    const error = await tryMaterial({ priority: 'URGENT' });
    expect(error.status).toBe(400);
    const { body } = await tryMaterial({
      title: 'Najlon za prozore',
      priority: 'URGENT',
      urgencyCriterion: 'EXPOSED_TO_WEATHER',
    });
    expect(body).toMatchObject({ priority: 'HIGH', urgencyStatus: 'REQUESTED' });
  });

  it('not more than the limit', async () => {
    const { client } = await scenario.signUp();
    const { id } = await scenario.draft(client, { needs: false });
    const categoryId = await scenario.category('crep');
    await app.prisma.requirement.createMany({
      data: Array.from({ length: 60 }, (_, index) => ({
        projectId: id,
        categoryId,
        type: 'MATERIAL' as const,
        title: `Crep ${index}`,
        requiredQuantity: 1,
        unit: 'PIECE' as const,
      })),
    });
    const error = await client.failing('POST', `/projects/${id}/requirements`, {
      type: 'MATERIAL',
      categoryId,
      title: 'Još crepa',
      requiredQuantity: 1,
      unit: 'PIECE',
      condition: 'NEW_ONLY',
      priority: 'LOW',
    });
    expect(error.code).toBe('TOO_MANY_REQUIREMENTS');
  });
});

describe('changing needs of a public project', () => {
  it('shows a new need on the page and in the timeline', async () => {
    const { owner, project } = await scenario.published(admin);
    await scenario.material(owner, project.id, {
      category: 'cement',
      title: 'Cement za košuljicu',
      unit: 'BAG',
      requiredQuantity: 12,
    });
    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.requirements.map(({ title }) => title)).toContain('Cement za košuljicu');
    expect(page.updates[0]).toMatchObject({
      type: 'REQUIREMENT_ADDED',
      title: 'Cement za košuljicu',
      body: '12 džakova',
    });
  });

  it('cannot go below what has already arrived', async () => {
    const { owner, material } = await scenario.published(admin);
    await owner.post(`/requirements/${material.id}/contributions`, scenario.delivery(4));
    const base = {
      type: 'MATERIAL',
      categoryId: material.categoryId,
      title: 'PVC prozori',
      unit: 'PIECE',
      condition: 'NEW_ONLY',
      priority: 'NORMAL',
    };
    const tooLow = await owner.failing('PUT', `/requirements/${material.id}`, {
      ...base,
      requiredQuantity: 3,
    });
    expect(tooLow.errors?.[0]?.path).toBe('requiredQuantity');
    const otherUnit = await owner.failing('PUT', `/requirements/${material.id}`, {
      ...base,
      unit: 'SET',
      requiredQuantity: 10,
    });
    expect(otherUnit.errors?.[0]?.path).toBe('unit');

    const exact = await owner.put<OwnerRequirement>(`/requirements/${material.id}`, {
      ...base,
      requiredQuantity: 4,
    });
    expect(exact).toMatchObject({ status: 'FULFILLED', remainingQuantity: 0 });
    const more = await owner.put<OwnerRequirement>(`/requirements/${material.id}`, {
      ...base,
      requiredQuantity: 6,
    });
    expect(more).toMatchObject({ status: 'PARTIALLY_FULFILLED', remainingQuantity: 2 });
  });

  it('keeps the record of help when a need is cancelled and brought back', async () => {
    const { owner, project, material } = await scenario.published(admin);
    await owner.post(`/requirements/${material.id}/contributions`, scenario.delivery(4));
    expect((await owner.failing('DELETE', `/requirements/${material.id}`)).code).toBe(
      'REQUIREMENT_IN_USE',
    );

    const cancelled = await owner.post<OwnerRequirement>(`/requirements/${material.id}/cancel`);
    expect(cancelled).toMatchObject({ status: 'CANCELLED', confirmedQuantity: 4 });
    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.requirements.map(({ id }) => id)).not.toContain(material.id);

    const reopened = await owner.post<OwnerRequirement>(`/requirements/${material.id}/reopen`);
    expect(reopened).toMatchObject({ status: 'PARTIALLY_FULFILLED', remainingQuantity: 6 });
  });

  it('tells people who offered help that it is no longer needed', async () => {
    const { owner, project, material, service } = await scenario.published(admin);
    const [first, second] = ['prozori@example.org', 'majstor@example.org'];
    await app
      .client()
      .post(`/requirements/${material.id}/offers`, scenario.offer({ email: first }));
    await app
      .client()
      .post(
        `/requirements/${service.id}/offers`,
        scenario.offer({ email: second, quantity: null }),
      );
    await owner.post(`/requirements/${material.id}/cancel`);
    // Pressing the button twice doesn't write to them twice.
    await owner.post(`/requirements/${material.id}/cancel`);

    const messages = (await app.mailFor(first)).filter(({ subject }) =>
      subject.startsWith('Pomoć više nije potrebna'),
    );
    expect(messages).toHaveLength(1);
    expect(messages[0]?.text).toContain(material.title);
    expect((await app.mailFor(second)).map(({ subject }) => subject).join()).not.toMatch(
      /više nije potrebna/,
    );
    const statuses = (await scenario.offers(owner, project.id)).map(
      ({ requirement, status }) => [requirement.id, status] as const,
    );
    expect(Object.fromEntries(statuses)).toEqual({
      [material.id]: 'CANCELLED',
      [service.id]: 'SUBMITTED',
    });
  });

  it('keeps an approved "urgent" only for the approved reason', async () => {
    const { owner, project } = await scenario.published(admin);
    const urgent = await scenario.material(owner, project.id, {
      title: 'Ulazna vrata',
      priority: 'URGENT',
      urgencyCriterion: 'CANNOT_BE_SECURED',
    });
    await admin.post(`/admin/requirements/${urgent.id}/urgency`, { approve: true });
    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.priority).toBe('URGENT');
    expect(page.requirements[0]?.title).toBe('Ulazna vrata');

    const body = {
      type: 'MATERIAL',
      categoryId: urgent.categoryId,
      title: 'Ulazna vrata sa štokom',
      requiredQuantity: 1,
      unit: 'PIECE',
      condition: 'NEW_ONLY',
      priority: 'URGENT',
    };
    const same = await owner.put<OwnerRequirement>(`/requirements/${urgent.id}`, {
      ...body,
      urgencyCriterion: 'CANNOT_BE_SECURED',
    });
    expect(same.priority).toBe('URGENT');
    const other = await owner.put<OwnerRequirement>(`/requirements/${urgent.id}`, {
      ...body,
      urgencyCriterion: 'FAMILY_DISPLACED',
    });
    expect(other).toMatchObject({ priority: 'HIGH', urgencyStatus: 'REQUESTED' });
  });
});

describe('public directories', () => {
  let directory: TestApp;
  let own: Scenario;

  beforeAll(async () => {
    directory = await startApp();
    own = new Scenario(directory);
    const { client: moderator } = await own.admin();

    const first = await own.published(moderator, {
      details: { title: 'Prva kuća sa prozorima' },
      needs: true,
    });
    await own.material(first.owner, first.project.id, {
      category: 'termoizolacija',
      title: 'Stiropor',
      unit: 'SQUARE_METER',
      requiredQuantity: 40.5,
    });
    await first.owner.post(`/requirements/${first.material.id}/contributions`, own.delivery(4));

    const second = await own.published(moderator, { details: { title: 'Druga kuća sa krovom' } });
    const door = await own.material(second.owner, second.project.id, {
      category: 'vrata',
      title: 'Ulazna vrata',
      requiredQuantity: 1,
      priority: 'URGENT',
      urgencyCriterion: 'CANNOT_BE_SECURED',
      dimensions: '100 × 205 cm',
      condition: 'NEW_ONLY',
    });
    await moderator.post(`/admin/requirements/${door.id}/urgency`, { approve: true });

    // Neither a draft nor a hidden project may influence anything below.
    const { client: third } = await own.signUp();
    await own.draft(third);
    const hidden = await own.published(moderator);
    await hidden.owner.post(`/projects/${hidden.project.id}/transition`, { action: 'UNPUBLISH' });
  });
  afterAll(() => directory.close());

  const titles = async (query: string) => {
    const { items } = await directory.client().get<Paginated<ProjectCard>>(`/projects?${query}`);
    return items.map(({ title }) => title);
  };

  it('adds up what is missing, separately for each unit', async () => {
    const summary = await directory
      .client()
      .get<CategorySummary[]>('/requirements/materials/summary');
    expect(
      summary.map(({ category, quantities, projectCount, urgentCount }) => ({
        slug: category.slug,
        quantities,
        projectCount,
        urgentCount,
      })),
    ).toEqual([
      {
        slug: 'pvc-stolarija',
        // 10 − 4 in the first house and 10 in the second.
        quantities: [{ unit: 'PIECE', outstanding: 16 }],
        projectCount: 2,
        urgentCount: 0,
      },
      {
        slug: 'vrata',
        quantities: [{ unit: 'PIECE', outstanding: 1 }],
        projectCount: 1,
        urgentCount: 1,
      },
      {
        slug: 'termoizolacija',
        quantities: [{ unit: 'SQUARE_METER', outstanding: 40.5 }],
        projectCount: 1,
        urgentCount: 0,
      },
    ]);
    const services = await directory
      .client()
      .get<CategorySummary[]>('/requirements/services/summary');
    expect(services).toMatchObject([
      { category: { slug: 'montaza-prozora-i-vrata' }, quantities: [], projectCount: 2 },
    ]);
  });

  it.each([
    ['category=vrata', ['Druga kuća sa krovom']],
    ['category=termoizolacija', ['Prva kuća sa prozorima']],
    [
      'category=vrata,termoizolacija&sort=oldest',
      ['Prva kuća sa prozorima', 'Druga kuća sa krovom'],
    ],
    ['priority=urgent', ['Druga kuća sa krovom']],
    // The second family needs windows and has something urgent, but its windows aren't urgent.
    ['category=pvc-stolarija&priority=urgent', []],
    ['type=craft&sort=oldest', ['Prva kuća sa prozorima', 'Druga kuća sa krovom']],
    ['type=machinery', []],
    ['q=STIROPOR', ['Prva kuća sa prozorima']],
    // Without diacritics, in any order, and every word has to match.
    ['q=kuca%20druga', ['Druga kuća sa krovom']],
    ['published=7d&sort=urgent', ['Druga kuća sa krovom', 'Prva kuća sa prozorima']],
    ['settlement=baric&sort=newest', ['Druga kuća sa krovom', 'Prva kuća sa prozorima']],
    ['settlement=negde-drugde', []],
  ])('filters projects by %s', async (query, expected) => {
    expect(await titles(query)).toEqual(expected);
  });

  it('pages through results', async () => {
    const first = await directory
      .client()
      .get<Paginated<ProjectCard>>('/projects?pageSize=1&sort=oldest');
    const second = await directory
      .client()
      .get<Paginated<ProjectCard>>('/projects?pageSize=1&sort=oldest&page=2');
    expect(first).toMatchObject({ page: 1, pageSize: 1, total: 2, totalPages: 2 });
    expect([first.items[0]?.title, second.items[0]?.title]).toEqual([
      'Prva kuća sa prozorima',
      'Druga kuća sa krovom',
    ]);
  });

  it.each(['sort=hack', 'page=0', 'page=abc', 'pageSize=5000', 'priority=super', "category='--"])(
    'refuses the filter %s',
    async (query) => {
      expect((await directory.client().failing('GET', `/projects?${query}`)).status).toBe(400);
    },
  );

  it('treats special characters in a search as ordinary text', async () => {
    for (const q of ['%', '_', "' OR 1=1 --", '\\', '"', '🙂']) {
      const { items } = await directory
        .client()
        .get<Paginated<ProjectCard>>(`/projects?q=${encodeURIComponent(q)}`);
      expect(items.length).toBeLessThanOrEqual(2);
    }
  });

  it.each([
    ['category=vrata', ['Ulazna vrata']],
    ['priority=urgent', ['Ulazna vrata']],
    ['q=205', ['Ulazna vrata']],
    ['condition=new_only', ['Ulazna vrata']],
    ['minQuantity=7&maxQuantity=20', ['PVC prozori']],
    ['maxQuantity=6', ['Ulazna vrata', 'PVC prozori']],
  ])('filters materials by %s', async (query, expected) => {
    const { items } = await directory
      .client()
      .get<Paginated<DirectoryRequirement>>(`/requirements/materials?${query}`);
    expect(items.map(({ title }) => title)).toEqual(expected);
  });

  it('links each need to its project, without private data', async () => {
    const { items } = await directory
      .client()
      .get<Paginated<DirectoryRequirement>>('/requirements/materials?category=vrata');
    expect(items[0]?.project).toMatchObject({
      title: 'Druga kuća sa krovom',
      location: { settlement: 'Barič', area: 'kod škole' },
      hasPublicPhone: true,
    });
  });

  it('stops listing a need as soon as it is fulfilled', async () => {
    const { client: moderator } = await own.admin();
    const { owner, project, material, service } = await own.published(moderator);
    await owner.post(`/requirements/${material.id}/contributions`, own.delivery(10));
    await owner.post(`/requirements/${service.id}/contributions`, own.work(true));
    const managed = await owner.get<OwnerProject>(`/projects/${project.id}/manage`);
    expect(managed.requirements.every(({ status }) => status === 'FULFILLED')).toBe(true);
    const { items } = await directory
      .client()
      .get<Paginated<DirectoryRequirement>>('/requirements/materials?pageSize=50');
    expect(items.map(({ id }) => id)).not.toContain(material.id);
  });
});
