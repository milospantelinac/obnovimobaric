import { randomUUID } from 'node:crypto';
import type { OwnerContribution, OwnerProject, Paginated, ProjectDetail } from '@obnovimo/shared';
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

const needOf = async (owner: Client, projectId: string, id: string) => {
  const project = await owner.get<OwnerProject>(`/projects/${projectId}/manage`);
  return project.requirements.find((need) => need.id === id)!;
};

describe('material deliveries', () => {
  it('add up, and only they change what is still missing', async () => {
    const { owner, project, material } = await scenario.published(admin);
    await owner.post(
      `/requirements/${material.id}/contributions`,
      scenario.delivery(3, { donorLabel: 'komšija Mile' }),
    );
    expect(await needOf(owner, project.id, material.id)).toMatchObject({
      status: 'PARTIALLY_FULFILLED',
      confirmedQuantity: 3,
      remainingQuantity: 7,
    });

    await owner.post(`/requirements/${material.id}/contributions`, scenario.delivery(7));
    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    const need = page.requirements.find(({ id }) => id === material.id);
    expect(need).toMatchObject({
      status: 'FULFILLED',
      confirmedQuantity: 10,
      remainingQuantity: 0,
    });
    expect(page.progress.materials).toEqual({ fulfilled: 1, partial: 0, total: 1 });
    expect(page.updates.slice(0, 2)).toMatchObject([
      { type: 'MATERIAL_RECEIVED', quantity: 7, unit: 'PIECE' },
      { type: 'MATERIAL_RECEIVED', quantity: 3, unit: 'PIECE' },
    ]);
    // Who brought it is the family's own note.
    expect(JSON.stringify(page)).not.toContain('Mile');
  });

  it('can be confirmed with decimals without rounding errors', async () => {
    const { owner, project } = await scenario.published(admin);
    const sand = await scenario.material(owner, project.id, {
      category: 'beton',
      title: 'Beton',
      unit: 'CUBIC_METER',
      requiredQuantity: 0.3,
    });
    await owner.post(`/requirements/${sand.id}/contributions`, scenario.delivery(0.1));
    await owner.post(`/requirements/${sand.id}/contributions`, scenario.delivery(0.2));
    // 0.1 + 0.2 is famously not 0.3 in floating point.
    expect(await needOf(owner, project.id, sand.id)).toMatchObject({
      status: 'FULFILLED',
      confirmedQuantity: 0.3,
      remainingQuantity: 0,
    });
  });

  it('cannot exceed what is needed', async () => {
    const { owner, material } = await scenario.published(admin);
    await owner.post(`/requirements/${material.id}/contributions`, scenario.delivery(8));
    const error = await owner.failing(
      'POST',
      `/requirements/${material.id}/contributions`,
      scenario.delivery(3),
    );
    expect(error).toMatchObject({ status: 409, code: 'QUANTITY_EXCEEDS_REMAINING' });
    expect(error.message).toContain('2 komada');
  });

  it.each([0, -1, 1.5, '2', null])('refuses the quantity %s', async (quantity) => {
    const { owner, material } = await scenario.published(admin);
    const { status } = await owner.request('POST', `/requirements/${material.id}/contributions`, {
      body: { ...scenario.delivery(1), quantity },
    });
    expect(status).toBe(400);
  });

  it('count once when the phone sends the same confirmation twice', async () => {
    const { owner, project, material } = await scenario.published(admin);
    const delivery = scenario.delivery(2);
    const first = await owner.post<OwnerContribution>(
      `/requirements/${material.id}/contributions`,
      delivery,
    );
    const second = await owner.post<OwnerContribution>(
      `/requirements/${material.id}/contributions`,
      delivery,
    );
    expect(second.id).toBe(first.id);
    expect((await needOf(owner, project.id, material.id)).confirmedQuantity).toBe(2);
  });

  it('can be corrected, and the correction stays on record', async () => {
    const { owner, project, material } = await scenario.published(admin);
    const wrong = await owner.post<OwnerContribution>(
      `/requirements/${material.id}/contributions`,
      scenario.delivery(10),
    );
    expect((await needOf(owner, project.id, material.id)).status).toBe('FULFILLED');

    const voided = await owner.post<OwnerContribution>(`/contributions/${wrong.id}/void`, {
      reason: 'Greškom uneto deset umesto jedan',
    });
    expect(voided).toMatchObject({ status: 'VOIDED', quantity: 10 });
    expect(await needOf(owner, project.id, material.id)).toMatchObject({
      status: 'OPEN',
      confirmedQuantity: 0,
    });
    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.updates.map(({ type }) => type)).not.toContain('MATERIAL_RECEIVED');
    expect(
      (await owner.failing('POST', `/contributions/${wrong.id}/void`, { reason: 'Opet' })).code,
    ).toBe('ALREADY_VOIDED');
    const { items } = await owner.get<Paginated<OwnerContribution>>(
      `/projects/${project.id}/contributions`,
    );
    expect(items).toHaveLength(1);
  });

  it('can be recorded while the project is hidden, but not before it was ever public', async () => {
    const { owner, project, material } = await scenario.published(admin);
    await owner.post(`/projects/${project.id}/transition`, { action: 'UNPUBLISH' });
    await owner.post(`/requirements/${material.id}/contributions`, scenario.delivery(1));

    const { client } = await scenario.signUp();
    const draft = await scenario.draft(client);
    const need = draft.requirements.find(({ type }) => type === 'MATERIAL');
    expect(
      (
        await client.failing(
          'POST',
          `/requirements/${need?.id}/contributions`,
          scenario.delivery(1),
        )
      ).code,
    ).toBe('NOT_PUBLISHED');
  });
});

describe('completed services', () => {
  it('can be confirmed in parts until the family says the work is done', async () => {
    const { owner, project, service } = await scenario.published(admin);
    await owner.post(`/requirements/${service.id}/contributions`, scenario.work(false));
    expect((await needOf(owner, project.id, service.id)).status).toBe('PARTIALLY_FULFILLED');
    await owner.post(
      `/requirements/${service.id}/contributions`,
      scenario.work(true, { completedScope: 'Ugrađeni svi prozori' }),
    );

    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.requirements.find(({ id }) => id === service.id)?.status).toBe('FULFILLED');
    expect(page.progress.services).toEqual({ fulfilled: 1, partial: 0, total: 1 });
    expect(page.updates[0]).toMatchObject({
      type: 'SERVICE_COMPLETED',
      title: 'Ugradnja prozora',
      body: 'Ugrađeni svi prozori',
      quantity: null,
    });
    expect(
      (
        await owner.failing(
          'POST',
          `/requirements/${service.id}/contributions`,
          scenario.work(true),
        )
      ).code,
    ).toBe('ALREADY_FULFILLED');
  });

  it('cannot be confirmed as material, or the other way round', async () => {
    const { owner, material, service } = await scenario.published(admin);
    expect(
      (
        await owner.failing(
          'POST',
          `/requirements/${service.id}/contributions`,
          scenario.delivery(1),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await owner.failing(
          'POST',
          `/requirements/${material.id}/contributions`,
          scenario.work(true),
        )
      ).status,
    ).toBe(400);
  });
});

describe('who may confirm', () => {
  it('is only the family: not a visitor, a donor, another family or an administrator', async () => {
    const { material, project, owner } = await scenario.published(admin);
    const { client: donor } = await scenario.signUp('DONOR');
    const { client: otherFamily } = await scenario.signUp();
    const statuses = await Promise.all(
      [app.client(), donor, otherFamily, admin].map(
        async (client) =>
          (
            await client.failing(
              'POST',
              `/requirements/${material.id}/contributions`,
              scenario.delivery(1),
            )
          ).status,
      ),
    );
    expect(statuses).toEqual([401, 404, 404, 404]);
    expect((await needOf(owner, project.id, material.id)).confirmedQuantity).toBe(0);
  });
});

describe('simultaneous confirmations', () => {
  it('never exceed the need and never lose a delivery', async () => {
    const { owner, project, material } = await scenario.published(admin);
    // Fifteen confirmations of one piece each, all at once, for a need of ten.
    const results = await Promise.all(
      Array.from({ length: 15 }, () =>
        owner.request('POST', `/requirements/${material.id}/contributions`, {
          body: scenario.delivery(1),
        }),
      ),
    );
    const statuses = results.map(({ status }) => status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(10);
    expect(statuses.filter((status) => status === 409)).toHaveLength(5);
    expect(await needOf(owner, project.id, material.id)).toMatchObject({
      status: 'FULFILLED',
      confirmedQuantity: 10,
    });
    const stored = await app.prisma.contribution.aggregate({
      where: { requirementId: material.id, status: 'CONFIRMED' },
      _sum: { quantity: true },
    });
    expect(stored._sum.quantity?.toNumber()).toBe(10);
  });

  it('with the same key create one record', async () => {
    const { owner, project, material } = await scenario.published(admin);
    const delivery = scenario.delivery(2);
    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        owner.request<OwnerContribution>('POST', `/requirements/${material.id}/contributions`, {
          body: delivery,
        }),
      ),
    );
    expect(new Set(results.map(({ body }) => body.id)).size).toBe(1);
    expect((await needOf(owner, project.id, material.id)).confirmedQuantity).toBe(2);
  });

  it('stay correct while the family changes the need at the same time', async () => {
    const { owner, project, material } = await scenario.published(admin);
    const change = (requiredQuantity: number) =>
      owner.request('PUT', `/requirements/${material.id}`, {
        body: {
          type: 'MATERIAL',
          categoryId: material.categoryId,
          title: 'PVC prozori',
          requiredQuantity,
          unit: 'PIECE',
          condition: 'NEW_ONLY',
          priority: 'NORMAL',
        },
      });
    const results = await Promise.all([
      owner.request('POST', `/requirements/${material.id}/contributions`, {
        body: scenario.delivery(6),
      }),
      change(5),
      owner.request('POST', `/requirements/${material.id}/contributions`, {
        body: scenario.delivery(4),
      }),
      change(8),
    ]);
    expect(results.every(({ status }) => [200, 201, 400, 409].includes(status))).toBe(true);
    const need = await needOf(owner, project.id, material.id);
    const stored = await app.prisma.contribution.aggregate({
      where: { requirementId: material.id, status: 'CONFIRMED' },
      _sum: { quantity: true },
    });
    expect(need.confirmedQuantity).toBe(stored._sum.quantity?.toNumber() ?? 0);
    expect(need.confirmedQuantity).toBeLessThanOrEqual(need.requiredQuantity ?? 0);
  });

  it('are stopped by the database, too, if the application ever fails to', async () => {
    const { material } = await scenario.published(admin);
    await expect(
      app.prisma.requirement.update({
        where: { id: material.id },
        data: { confirmedQuantity: 11 },
      }),
    ).rejects.toThrow();
    await expect(
      app.prisma.contribution.create({
        data: {
          requirementId: material.id,
          projectId: randomUUID(),
          quantity: 1,
          idempotencyKey: randomUUID(),
        },
      }),
    ).rejects.toThrow();
  });
});
