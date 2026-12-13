import type {
  AdminCategory,
  AdminOverview,
  AdminProject,
  AdminReport,
  AdminUserRow,
  AdminVerification,
  AuditLogEntry,
  CategoryInfo,
  OwnerProject,
  OwnerRequirement,
  Paginated,
  ProjectCard,
  ProjectDetail,
} from '@obnovimo/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app.js';
import type { Client } from '../support/client.js';
import { PASSWORD, photograph, Scenario } from '../support/scenario.js';

let app: TestApp;
let scenario: Scenario;
let admin: Client;
let adminId: string;

beforeAll(async () => {
  app = await startApp();
  scenario = new Scenario(app);
  const account = await scenario.admin();
  admin = account.client;
  adminId = account.user.id;
});
afterAll(() => app.close());

const REASON = 'Razlog koji porodica može da pročita.';

const audit = async (entityId: string) =>
  (await admin.get<Paginated<AuditLogEntry>>(`/admin/audit-log?entityId=${entityId}&pageSize=50`))
    .items;

const pageOf = (slug: string) => app.client().get<ProjectDetail>(`/projects/${slug}`);

describe('the queues', () => {
  it('show what is waiting', async () => {
    const before = await admin.get<AdminOverview>('/admin/overview');
    const { client: owner } = await scenario.signUp();
    const { id } = await scenario.draft(owner);
    await scenario.material(owner, id, {
      title: 'Vrata',
      priority: 'URGENT',
      urgencyCriterion: 'CANNOT_BE_SECURED',
    });
    await scenario.submit(owner, id);

    const after = await admin.get<AdminOverview>('/admin/overview');
    expect(after.pendingProjects - before.pendingProjects).toBe(1);
    expect(after.urgencyRequests - before.urgencyRequests).toBe(1);
    const queue = await admin.get<Paginated<{ id: string; urgencyRequests: number }>>(
      '/admin/projects?status=pending_review&pageSize=50',
    );
    expect(queue.items.at(-1)).toMatchObject({ id, urgencyRequests: 1 });
  });
});

describe('moderating a project', () => {
  it('leaves a trace that nobody can change', async () => {
    const { project } = await scenario.published(admin);
    const [entry] = await audit(project.id);
    expect(entry).toMatchObject({
      action: 'PROJECT_APPROVED',
      actor: 'Test Administrator',
      entityType: 'Project',
      subject: project.title,
      projectId: project.id,
      metadata: { statusBefore: 'PENDING_REVIEW' },
    });
    expect(entry?.requestId).toBeTruthy();

    const where = { entityId: project.id };
    await expect(
      app.prisma.auditLog.updateMany({ where, data: { action: 'NIŠTA' } }),
    ).rejects.toThrow();
    await expect(app.prisma.auditLog.deleteMany({ where })).rejects.toThrow();
    expect(await audit(project.id)).toHaveLength(1);
  });

  it('decides about "urgent" for one of the defined reasons', async () => {
    const { owner, user, project, material } = await scenario.published(admin);
    const request = await scenario.material(owner, project.id, {
      title: 'Cigla za zid',
      priority: 'URGENT',
      urgencyCriterion: 'EXPOSED_TO_WEATHER',
    });
    const path = `/admin/requirements/${request.id}/urgency`;
    expect((await admin.failing('POST', path, { approve: false })).errors?.[0]?.path).toBe(
      'reason',
    );
    await admin.post(path, { approve: false, reason: REASON });
    expect((await app.mailFor(user.email)).at(-1)?.text).toContain(REASON);
    expect((await pageOf(project.slug)).priority).toBe('HIGH');

    await admin.post(path, { approve: true });
    expect((await pageOf(project.slug)).priority).toBe('URGENT');
    // A need for which nobody asked can't be made urgent by an administrator.
    expect(
      (await admin.failing('POST', `/admin/requirements/${material.id}/urgency`, { approve: true }))
        .code,
    ).toBe('NOT_REQUESTED');

    // "Urgent" disappears from the project with the last urgent need.
    await owner.post(`/requirements/${request.id}/contributions`, scenario.delivery(10));
    expect((await pageOf(project.slug)).priority).toBe('NORMAL');
  });

  it('records who verified the damage, and never claims it otherwise', async () => {
    const { project } = await scenario.published(admin);
    const path = `/admin/projects/${project.id}/damage-verification`;
    expect((await admin.failing('PUT', path, { verified: true })).status).toBe(400);

    const source = 'Zapisnik opštinske komisije od 3. novembra';
    await admin.put(path, { verified: true, source });
    expect((await pageOf(project.slug)).damageVerification).toMatchObject({
      status: 'VERIFIED',
      source,
    });
    await admin.put(path, { verified: false, reason: REASON });
    expect((await pageOf(project.slug)).damageVerification).toEqual({
      status: 'NOT_VERIFIED',
      source: null,
      verifiedAt: null,
    });
    const { items } = await admin.get<Paginated<AdminVerification>>('/admin/verifications');
    expect(items.slice(0, 2).map(({ action }) => action)).toEqual([
      'DAMAGE_VERIFICATION_REMOVED',
      'DAMAGE_VERIFIED',
    ]);
  });

  it('takes private details out of the text, the address and the search', async () => {
    const { user, project } = await scenario.published(admin, {
      details: { title: 'Kuća gospođe Zorice Primer' },
    });
    expect(project.slug).toContain('zorice');
    const { slug } = await admin.put<AdminProject>(`/admin/projects/${project.id}/redaction`, {
      title: 'Obnova porodične kuće',
      description: 'Opis bez ličnih podataka, koji i dalje objašnjava šta je potrebno.',
      reason: REASON,
    });
    expect(slug).not.toContain('zorice');
    expect((await app.client().failing('GET', `/projects/${project.slug}`)).status).toBe(404);
    const page = await pageOf(slug);
    expect(JSON.stringify(page)).not.toMatch(/zoric/i);
    const found = await app.client().get<Paginated<ProjectCard>>('/projects?q=zorice');
    expect(found.items).toEqual([]);
    // What was removed isn't repeated in a log from which nothing can be removed.
    expect(JSON.stringify(await audit(project.id))).not.toMatch(/zoric/i);
    // The family has probably shared the old address with somebody.
    const message = (await app.mailFor(user.email)).at(-1);
    expect(message?.text).toContain('linkovi koje ste ranije delili više ne rade');
    expect(message?.text).not.toMatch(/zoric/i);
  });

  it('takes private details out of a need and its entry in the timeline', async () => {
    const { owner, project } = await scenario.published(admin);
    const need = await scenario.material(owner, project.id, { title: 'Crep za Zoricu Primer' });
    await admin.put(`/admin/requirements/${need.id}/redaction`, { title: 'Crep', reason: REASON });
    expect(JSON.stringify(await pageOf(project.slug))).not.toMatch(/zoric/i);
  });

  it('hides a photograph from everybody but the family', async () => {
    const { owner, user, project } = await scenario.published(admin);
    const [cover] = project.images;
    const second = await owner.upload<{ id: string }>(
      `/projects/${project.id}/images`,
      await photograph(),
    );
    const path = `/admin/images/${cover?.id}/visibility`;
    expect((await admin.failing('POST', path, { hidden: true })).errors?.[0]?.path).toBe('reason');
    await admin.post(path, { hidden: true, reason: REASON });

    const page = await pageOf(project.slug);
    expect(page.images.map(({ id }) => id)).toEqual([second.id]);
    expect(page.images[0]?.isCover).toBe(true);
    const file = `/media/${cover?.id}/small`;
    expect((await app.client().request('GET', file)).status).toBe(404);
    expect((await owner.request('GET', file)).status).toBe(200);
    const own = await owner.get<OwnerProject>(`/projects/${project.id}/manage`);
    expect(own.images.find(({ id }) => id === cover?.id)?.hiddenReason).toBe(REASON);
    expect((await app.mailFor(user.email)).at(-1)?.text).toContain(REASON);

    await admin.post(path, { hidden: false });
    expect((await app.client().request('GET', file)).status).toBe(200);
  });

  it('hides a post from the timeline', async () => {
    const { owner, project } = await scenario.published(admin);
    await owner.post(`/projects/${project.id}/updates`, { body: 'Objava koja krši pravila.' });
    const [update] = (await pageOf(project.slug)).updates;
    await admin.post(`/admin/updates/${update?.id}/visibility`, { hidden: true, reason: REASON });
    expect((await pageOf(project.slug)).updates.map(({ id }) => id)).not.toContain(update?.id);
    const seen = await admin.get<AdminProject>(`/admin/projects/${project.id}`);
    expect(seen.updates.find(({ id }) => id === update?.id)?.isHidden).toBe(true);
  });
});

describe('accounts', () => {
  it('can be suspended, which hides their projects and signs them out', async () => {
    const { owner, user, project, material } = await scenario.published(admin);
    await admin.post(`/admin/users/${user.id}/moderate`, { action: 'SUSPEND', reason: REASON });

    expect((await owner.failing('GET', '/auth/me')).status).toBe(401);
    const login = await app
      .client()
      .failing('POST', '/auth/login', { email: user.email, password: PASSWORD });
    expect(login.status).toBe(403);
    expect(login.message).toContain(REASON.replace(/\.$/, ''));
    const visitor = app.client();
    expect((await visitor.failing('GET', `/projects/${project.slug}`)).status).toBe(410);
    expect((await visitor.failing('POST', `/projects/${project.id}/contact/reveal`)).status).toBe(
      404,
    );
    expect(
      (await visitor.failing('POST', `/requirements/${material.id}/offers`, scenario.offer()))
        .status,
    ).toBe(404);
    expect((await visitor.request('GET', `/media/${project.images[0]?.id}/small`)).status).toBe(
      404,
    );

    await admin.post(`/admin/users/${user.id}/moderate`, { action: 'REACTIVATE' });
    await pageOf(project.slug);
    await app.client().post('/auth/login', { email: user.email, password: PASSWORD });
    expect((await audit(user.id)).map(({ action, subject }) => [action, subject])).toEqual([
      ['USER_REACTIVATED', user.displayName],
      ['USER_SUSPENDED', user.displayName],
    ]);

    // The log keeps what was decided, but not the name of somebody who has left.
    await app.prisma.user.delete({ where: { id: user.id } });
    expect((await audit(user.id)).map(({ subject }) => subject)).toEqual([null, null]);
    expect(await audit(project.id)).toMatchObject([{ subject: null, projectId: null }]);
  });

  it('do not say they are suspended to somebody who does not know the password', async () => {
    const { user } = await scenario.signUp();
    await admin.post(`/admin/users/${user.id}/moderate`, { action: 'SUSPEND', reason: REASON });
    const login = await app
      .client()
      .failing('POST', '/auth/login', { email: user.email, password: 'pogrešna lozinka' });
    expect(login).toMatchObject({ status: 401, code: 'LOGIN_FAILED' });
  });

  it('of administrators cannot be touched from the application', async () => {
    const other = await scenario.admin();
    for (const id of [other.user.id, adminId]) {
      const body = { action: 'SUSPEND', reason: REASON };
      expect((await admin.failing('POST', `/admin/users/${id}/moderate`, body)).status).toBe(403);
    }
  });

  it('can be found by name, address and role', async () => {
    const { user } = await scenario.signUp('DONOR');
    const { items } = await admin.get<Paginated<AdminUserRow>>(
      `/admin/users?role=donor&q=${encodeURIComponent(user.email.toUpperCase())}`,
    );
    expect(items.map(({ id }) => id)).toEqual([user.id]);
    expect(JSON.stringify(items)).not.toMatch(/argon2|password/i);
  });
});

describe('categories', () => {
  const category = (overrides: Record<string, unknown> = {}) => ({
    name: 'Oluci i opšivke',
    type: 'MATERIAL',
    group: 'MATERIAL',
    defaultUnit: 'METER',
    sortOrder: 500,
    isActive: true,
    ...overrides,
  });
  const findIn = async (name: string) =>
    (await admin.get<AdminCategory[]>('/admin/categories')).find((row) => row.name === name);

  it('can be added, and families can use them at once', async () => {
    await admin.post('/admin/categories', category());
    const offered = await app.client().get<CategoryInfo[]>('/categories?type=material');
    const added = offered.find(({ name }) => name === 'Oluci i opšivke');
    expect(added?.slug).toBe('oluci-i-opsivke');

    const { owner, project } = await scenario.published(admin);
    const need = await owner.post<OwnerRequirement>(`/projects/${project.id}/requirements`, {
      type: 'MATERIAL',
      categoryId: added?.id,
      title: 'Horizontalni oluk',
      requiredQuantity: 12.5,
      unit: 'METER',
      condition: 'NEW_ONLY',
      priority: 'NORMAL',
    });
    expect(need.category.slug).toBe('oluci-i-opsivke');

    // Renaming changes neither the address nor the needs, only what people read and search.
    await admin.put(`/admin/categories/${added?.id}`, category({ name: 'Limarija' }));
    expect((await findIn('Limarija'))?.slug).toBe('oluci-i-opsivke');
    const found = await app.client().get<Paginated<ProjectCard>>('/projects?q=limarija');
    expect(found.items.map(({ id }) => id)).toContain(project.id);

    // A retired category is no longer offered, but nothing that uses it disappears.
    await admin.put(
      `/admin/categories/${added?.id}`,
      category({ name: 'Limarija', isActive: false }),
    );
    const now = await app.client().get<CategoryInfo[]>('/categories?type=material');
    expect(now.map(({ id }) => id)).not.toContain(added?.id);
    expect((await pageOf(project.slug)).requirements.map(({ id }) => id)).toContain(need.id);
    expect(
      (
        await owner.failing('POST', `/projects/${project.id}/requirements`, {
          type: 'MATERIAL',
          categoryId: added?.id,
          title: 'Još oluka',
          requiredQuantity: 1,
          unit: 'METER',
          condition: 'NEW_ONLY',
          priority: 'LOW',
        })
      ).errors?.[0]?.path,
    ).toBe('categoryId');
  });

  it('need a name of their own and a group that fits', async () => {
    const [pvc] = await admin.get<AdminCategory[]>('/admin/categories');
    expect(
      (await admin.failing('POST', '/admin/categories', category({ name: pvc?.name }))).errors?.[0]
        ?.path,
    ).toBe('name');
    expect(
      (
        await admin.failing(
          'POST',
          '/admin/categories',
          category({ name: 'Nešto', group: 'CRAFT' }),
        )
      ).errors?.[0]?.path,
    ).toBe('group');
  });
});

describe('reports', () => {
  it('can be sent without a name and are followed up', async () => {
    const { project } = await scenario.published(admin);
    await app.client().post('/reports', {
      projectSlug: project.slug,
      reason: 'MONEY_REQUEST',
      description: 'Traže uplatu preko telefona.',
      contact: 'svedok@example.com',
    });
    const { items } = await admin.get<Paginated<AdminReport>>(
      '/admin/reports?status=open&pageSize=50',
    );
    const report = items.find((row) => row.project?.id === project.id);
    expect(report).toMatchObject({
      reason: 'MONEY_REQUEST',
      reporterContact: 'svedok@example.com',
    });
    const flagged = await admin.get<Paginated<{ id: string }>>(
      '/admin/projects?flag=reported&pageSize=50',
    );
    expect(flagged.items.map(({ id }) => id)).toContain(project.id);

    const path = `/admin/reports/${report?.id}`;
    expect((await admin.failing('PATCH', path, { status: 'RESOLVED' })).errors?.[0]?.path).toBe(
      'resolution',
    );
    await admin.patch(path, { status: 'RESOLVED', resolution: 'Porodica je upozorena.' });
    const seen = await admin.get<AdminProject>(`/admin/projects/${project.id}`);
    expect(seen.reports[0]).toMatchObject({
      status: 'RESOLVED',
      resolution: 'Porodica je upozorena.',
      handledBy: 'Test Administrator',
    });
  });

  it('are never visible to the family that was reported', async () => {
    const { owner, project } = await scenario.published(admin);
    await app.client().post('/reports', {
      projectSlug: project.slug,
      reason: 'OTHER',
      description: 'Nešto nije u redu sa opisom.',
      contact: 'tajni-svedok@example.com',
    });
    const own = await owner.get<OwnerProject>(`/projects/${project.id}/manage`);
    expect(JSON.stringify(own)).not.toContain('svedok');
  });

  it('are refused about things that do not exist', async () => {
    const error = await app.client().failing('POST', '/reports', {
      projectSlug: 'ne-postoji-12345',
      reason: 'OTHER',
      description: 'Nešto nije u redu sa opisom.',
    });
    expect(error.errors?.[0]?.path).toBe('projectSlug');
  });
});

describe('failed messages', () => {
  it('can be sent again after the mail server has been repaired', async () => {
    const { user } = await scenario.signUp();
    await app.mailFor(user.email);
    await app.prisma.notification.create({
      data: {
        type: 'PASSWORD_CHANGED',
        recipientEmail: user.email,
        userId: user.id,
        payload: {},
        status: 'FAILED',
        attempts: 8,
      },
    });
    expect((await admin.get<AdminOverview>('/admin/overview')).failedNotifications).toBe(1);
    const before = (await app.mailFor(user.email)).length;
    await admin.post('/admin/notifications/retry');
    expect(await app.mailFor(user.email)).toHaveLength(before + 1);
    expect((await admin.get<AdminOverview>('/admin/overview')).failedNotifications).toBe(0);
  });
});
