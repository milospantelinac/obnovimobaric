import { randomUUID } from 'node:crypto';
import type { OpenAPIObject } from '@nestjs/swagger';
import type { OwnerContribution, OwnerProject } from '@obnovimo/shared';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createOpenApiDocument } from '../../src/common/openapi/document.js';
import { StorageService } from '../../src/media/storage.service.js';
import { startApp, type TestApp } from '../support/app.js';
import type { Client } from '../support/client.js';
import { CONTACT, photograph, Scenario } from '../support/scenario.js';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
interface Operation {
  method: Method;
  path: string;
}

/** Everything that works without an account. A new entry here has to be a conscious decision. */
const PUBLIC = new Set([
  'GET /captcha',
  'GET /categories',
  'GET /health',
  'GET /health/ready',
  'GET /initiative',
  'GET /media/{imageId}/{variant}',
  'GET /organizations',
  'GET /organizations/{slug}',
  'GET /organizations/{slug}/logo',
  'GET /projects',
  'GET /projects/sitemap',
  'GET /projects/{id}/updates',
  'GET /projects/{idOrSlug}',
  'GET /providers',
  'GET /providers/{id}',
  'GET /requirements/all',
  'GET /requirements/export.xlsx',
  'GET /requirements/materials',
  'GET /requirements/materials/summary',
  'GET /requirements/services',
  'GET /requirements/services/summary',
  'GET /statistics',
  'POST /auth/forgot-password',
  'POST /auth/login',
  'POST /auth/logout',
  'POST /auth/refresh',
  'POST /auth/register',
  'POST /auth/reset-password',
  'POST /auth/verify-email',
  'POST /offers/cancel',
  'POST /projects/{id}/contact/reveal',
  'POST /providers/{id}/contact/reveal',
  'POST /reports',
  'POST /requirements/{id}/offers',
  'POST /visits',
]);

let app: TestApp;
let scenario: Scenario;
let admin: Client;
let document: OpenAPIObject;
let operations: Operation[];

beforeAll(async () => {
  app = await startApp({ RATE_LIMIT_ENABLED: 'false' });
  scenario = new Scenario(app);
  admin = (await scenario.admin()).client;
  document = createOpenApiDocument(app.app);
  operations = Object.entries(document.paths).flatMap(([path, item]) =>
    Object.keys(item).map((method) => ({
      method: method.toUpperCase() as Method,
      path: path.replace('/api/v1', ''),
    })),
  );
});
afterAll(() => app.close());

const nameOf = ({ method, path }: Operation) => `${method} ${path}`;
const withRandomIds = (path: string) => path.replace(/\{[^}]+\}/g, () => randomUUID());

describe('without an account', () => {
  it('only the listed operations are open', async () => {
    const open: string[] = [];
    const visitor = app.client();
    for (const operation of operations) {
      const { status } = await visitor.request(operation.method, withRandomIds(operation.path), {
        ...(operation.method === 'GET' ? {} : { body: {} }),
      });
      if (status !== 401 || operation.path === '/auth/refresh') open.push(nameOf(operation));
    }
    expect(open.sort()).toEqual([...PUBLIC].sort());
  });
});

describe('the administration', () => {
  it('is closed to families, donors and organizations', async () => {
    const routes = operations.filter(({ path }) => path.startsWith('/admin'));
    expect(routes.length).toBeGreaterThan(20);
    for (const type of ['FAMILY', 'DONOR', 'PROVIDER', 'ORGANIZATION'] as const) {
      const { client } = await scenario.signUp(type);
      for (const route of routes) {
        const { status } = await client.request(route.method, withRandomIds(route.path), {
          ...(route.method === 'GET' ? {} : { body: {} }),
        });
        expect([nameOf(route), status]).toEqual([nameOf(route), 403]);
      }
    }
  });

  it('closes the moment the rights are taken away', async () => {
    const { client, user } = await scenario.admin();
    await client.get('/admin/overview');
    await app.prisma.user.update({ where: { id: user.id }, data: { roles: ['DONOR'] } });
    expect((await client.failing('GET', '/admin/overview')).status).toBe(403);
  });
});

describe('the data of another family', () => {
  let stranger: Client;
  let strangersProject: OwnerProject;
  let theirs: Awaited<ReturnType<Scenario['published']>>;
  let contribution: OwnerContribution;
  let offerId: string;

  beforeAll(async () => {
    theirs = await scenario.published(admin);
    contribution = await theirs.owner.post<OwnerContribution>(
      `/requirements/${theirs.material.id}/contributions`,
      scenario.delivery(1),
    );
    await app.client().post(`/requirements/${theirs.material.id}/offers`, scenario.offer());
    const [offer] = await scenario.offers(theirs.owner, theirs.project.id);
    offerId = offer?.id ?? '';

    const own = await scenario.published(admin);
    stranger = own.owner;
    strangersProject = own.project;
  });

  it('can be neither read nor changed, and looks as if it did not exist', async () => {
    const { project, material } = theirs;
    const image = project.images[0]?.id;
    const need = {
      type: 'MATERIAL',
      categoryId: material.categoryId,
      title: 'Zlonamerno',
      requiredQuantity: 1,
      unit: 'PIECE',
      condition: 'NEW_ONLY',
      priority: 'LOW',
    };
    const attempts: [Method, string, unknown?][] = [
      ['GET', `/projects/${project.id}/manage`],
      ['GET', `/projects/${project.id}/offers`],
      ['GET', `/projects/${project.id}/contributions`],
      ['PUT', `/projects/${project.id}`, await scenario.details({ title: 'Zlonamerni naslov' })],
      ['DELETE', `/projects/${project.id}`],
      ['POST', `/projects/${project.id}/transition`, { action: 'UNPUBLISH' }],
      ['PUT', `/projects/${project.id}/contact`, CONTACT],
      ['DELETE', `/projects/${project.id}/contact/phone`],
      ['POST', `/projects/${project.id}/updates`, { body: 'Zlonamerna objava na tuđem projektu' }],
      ['PUT', `/projects/${project.id}/images/order`, { imageIds: [image] }],
      ['PATCH', `/projects/${project.id}/images/${image}`, { kind: 'BEFORE' }],
      ['DELETE', `/projects/${project.id}/images/${image}`],
      ['POST', `/projects/${project.id}/requirements`, need],
      ['PUT', `/requirements/${material.id}`, need],
      ['DELETE', `/requirements/${material.id}`],
      ['POST', `/requirements/${material.id}/cancel`],
      ['POST', `/requirements/${material.id}/reopen`],
      ['POST', `/requirements/${material.id}/arrangement`, { arranged: true }],
      ['POST', `/requirements/${material.id}/contributions`, scenario.delivery(1)],
      ['POST', `/contributions/${contribution.id}/void`, { reason: 'Zlonamerno brisanje' }],
      ['POST', `/offers/${offerId}/respond`, { action: 'ACCEPT' }],
      ['POST', `/offers/${offerId}/cancel`],
    ];
    const before = await theirs.owner.get<OwnerProject>(`/projects/${project.id}/manage`);
    for (const [method, path, body] of attempts) {
      const { status, code } = await stranger.failing(method, path, body);
      expect([method, path, status, code]).toEqual([method, path, 404, 'NOT_FOUND']);
    }
    const upload = await stranger.request('POST', `/projects/${project.id}/images`, {
      form: (() => {
        const form = new FormData();
        form.set('file', new Blob(['x']), 'x.jpg');
        return form;
      })(),
    });
    expect(upload.status).toBe(404);
    expect(await theirs.owner.get<OwnerProject>(`/projects/${project.id}/manage`)).toEqual(before);
  });

  it('cannot be reached through the stranger’s own project either', async () => {
    const own = strangersProject.id;
    const theirImage = theirs.project.images[0]?.id ?? '';
    const ownImage = strangersProject.images[0]!;
    const ownNeed = strangersProject.requirements.find(({ type }) => type === 'MATERIAL');

    for (const method of ['PATCH', 'DELETE'] as const) {
      const path = `/projects/${own}/images/${theirImage}`;
      const body = method === 'PATCH' ? { kind: 'BEFORE' } : undefined;
      expect((await stranger.failing(method, path, body)).status).toBe(404);
    }
    const pairing = { kind: 'AFTER', beforeImageId: theirImage };
    expect(
      (await stranger.failing('PATCH', `/projects/${own}/images/${ownImage.id}`, pairing))
        .errors?.[0]?.path,
    ).toBe('beforeImageId');
    const attaching = { kind: 'BEFORE', requirementId: theirs.material.id };
    expect(
      (await stranger.failing('PATCH', `/projects/${own}/images/${ownImage.id}`, attaching))
        .errors?.[0]?.path,
    ).toBe('requirementId');
    expect(
      (
        await stranger.failing(
          'POST',
          `/requirements/${ownNeed?.id}/contributions`,
          scenario.delivery(1, { offerId }),
        )
      ).errors?.[0]?.path,
    ).toBe('offerId');

    await theirs.owner.post(`/projects/${theirs.project.id}/updates`, {
      body: 'Naša porodična objava',
    });
    const update = await app.prisma.projectUpdate.findFirstOrThrow({
      where: { projectId: theirs.project.id, type: 'FAMILY_UPDATE' },
    });
    const form = new FormData();
    form.set('updateId', update.id);
    form.set('file', new Blob([new Uint8Array(await photograph())]), 'x.jpg');
    const { status, body } = await stranger.request('POST', `/projects/${own}/images`, { form });
    expect([status, body]).toMatchObject([400, { errors: [{ path: 'updateId' }] }]);
    expect((await stranger.failing('DELETE', `/projects/${own}/updates/${update.id}`)).status).toBe(
      404,
    );
  });

  it('cannot be confirmed with somebody else’s confirmation key', async () => {
    const delivery = scenario.delivery(1);
    await theirs.owner.post(`/requirements/${theirs.material.id}/contributions`, delivery);
    const ownNeed = strangersProject.requirements.find(({ type }) => type === 'MATERIAL');
    const { status, body } = await stranger.request(
      'POST',
      `/requirements/${ownNeed?.id}/contributions`,
      { body: delivery },
    );
    // Either refused or recorded separately, but never answered with the other family's record.
    expect(JSON.stringify(body)).not.toContain(theirs.material.id);
    expect([201, 409]).toContain(status);
  });
});

describe('every response', () => {
  it('carries protective headers and a request ID', async () => {
    const { headers } = await app.client().request('GET', '/projects');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(headers.get('x-frame-options')).toMatch(/deny|sameorigin/i);
    expect(headers.get('referrer-policy')).toBeTruthy();
    expect(headers.get('x-powered-by')).toBeNull();
    expect(headers.get('x-request-id')).toBeTruthy();
    expect(headers.get('cache-control')).toBe('no-store');
  });

  it('does not let other websites read it', async () => {
    const response = await fetch(`${app.url}/api/v1/projects`, {
      headers: { Origin: 'https://drugi-sajt.example' },
    });
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('hides internals when something breaks', async () => {
    await app.prisma.$executeRawUnsafe('ALTER TABLE "RequirementCategory" RENAME TO "Hidden"');
    try {
      const error = await app.client().failing('GET', '/categories');
      expect(error).toMatchObject({ status: 500, code: 'INTERNAL_ERROR' });
      expect(JSON.stringify(error)).not.toMatch(/RequirementCategory|prisma|select|stack/i);
    } finally {
      await app.prisma.$executeRawUnsafe('ALTER TABLE "Hidden" RENAME TO "RequirementCategory"');
    }
  });
});

describe('the health check', () => {
  it('says which part does not work', async () => {
    const broken = vi.spyOn(StorageService.prototype, 'isWritable').mockResolvedValue(false);
    try {
      const { status, body } = await app.client().request('GET', '/health/ready');
      expect(status).toBe(503);
      expect(body).toEqual({ status: 'error', checks: { database: true, storage: false } });
    } finally {
      broken.mockRestore();
    }
    expect((await app.client().request('GET', '/health/ready')).status).toBe(200);
  });
});

describe('the documentation', () => {
  it('describes every operation and its success', () => {
    expect(operations.length).toBeGreaterThan(85);
    for (const [path, item] of Object.entries(document.paths)) {
      for (const [method, operation] of Object.entries(item) as [
        string,
        { summary?: string; responses: object },
      ][]) {
        const success = Object.keys(operation.responses).filter((status) => status.startsWith('2'));
        expect([method, path, success.length > 0, Boolean(operation.summary)]).toEqual([
          method,
          path,
          true,
          true,
        ]);
      }
    }
  });
});
