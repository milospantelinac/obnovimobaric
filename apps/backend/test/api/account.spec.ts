import { mkdir, readdir, utimes } from 'node:fs/promises';
import { join } from 'node:path';
import type {
  OwnerContribution,
  OwnerProject,
  Paginated,
  PersonalDataExport,
  SessionUser,
  UserProfile,
} from '@obnovimo/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MaintenanceService } from '../../src/maintenance/maintenance.service.js';
import { AccountErasureService } from '../../src/users/account-erasure.service.js';
import { startApp, type TestApp } from '../support/app.js';
import type { Client } from '../support/client.js';
import { CONTACT, PASSWORD, PHONE, photograph, Scenario } from '../support/scenario.js';

let app: TestApp;
let scenario: Scenario;
let admin: Client;

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY);

beforeAll(async () => {
  app = await startApp();
  scenario = new Scenario(app);
  admin = (await scenario.admin()).client;
});
afterAll(() => app.close());

describe('the private profile', () => {
  it('can be changed without changing anything public', async () => {
    const { owner, project } = await scenario.published(admin);
    const changed = await owner.put<UserProfile>('/users/me', {
      displayName: 'Novo Ime',
      phone: '060 000 009',
      contactHours: 'uveče',
    });
    expect(changed).toMatchObject({ displayName: 'Novo Ime', phone: '+38160000009' });
    const contact = await app
      .client()
      .post<{ phone: string }>(`/projects/${project.id}/contact/reveal`);
    expect(contact.phone).toBe(PHONE);
  });

  it('can be exported with everything that belongs to the person, and nothing else', async () => {
    const { owner, user, project, material } = await scenario.published(admin);
    await app.client().post(`/requirements/${material.id}/offers`, scenario.offer());
    await owner.post(`/requirements/${material.id}/contributions`, scenario.delivery(2));
    const response = await owner.request<PersonalDataExport>('GET', '/users/me/export');
    expect(response.headers.get('content-disposition')).toContain('moji-podaci.json');
    const data = response.body;
    expect(data.account.email).toBe(user.email);
    expect(data.projects.map(({ id }) => id)).toEqual([project.id]);
    expect(data.receivedContributions).toHaveLength(1);
    // Whoever has several projects must see which one a consent belongs to.
    expect(data.account.consents.map(({ type, projectTitle }) => [type, projectTitle])).toEqual(
      expect.arrayContaining([
        ['TERMS_OF_USE', null],
        ['PUBLIC_PROJECT', project.title],
        ['PUBLIC_PHONE', project.title],
      ]),
    );
    expect(JSON.stringify(data)).not.toMatch(/argon2|passwordHash|tokenHash/);
    // Donors' data isn't the family's data.
    expect(JSON.stringify(data)).not.toContain('Petar Donator');
  });
});

describe('asking for the account to be deleted', () => {
  it('needs the password', async () => {
    const { client } = await scenario.signUp();
    const error = await client.failing('POST', '/users/me/deletion', { password: 'pogrešna' });
    expect(error.errors?.[0]?.path).toBe('password');
  });

  it('takes everything off the site at once', async () => {
    const { owner, user, project } = await scenario.published(admin);
    const tablet = app.client();
    await tablet.post('/auth/login', { email: user.email, password: PASSWORD });

    const changed = await owner.post<SessionUser>('/users/me/deletion', { password: PASSWORD });
    expect(changed.status).toBe('DELETION_REQUESTED');
    const waiting = new Date(changed.deletionScheduledFor ?? 0).getTime() - Date.now();
    expect(waiting / DAY).toBeCloseTo(14, 1);

    const visitor = app.client();
    expect((await visitor.failing('GET', `/projects/${project.slug}`)).status).toBe(410);
    expect((await visitor.failing('POST', `/projects/${project.id}/contact/reveal`)).status).toBe(
      404,
    );
    expect((await visitor.request('GET', `/media/${project.images[0]?.id}/small`)).status).toBe(
      404,
    );
    expect((await tablet.failing('GET', '/auth/me')).status).toBe(401);
    expect((await app.mailFor(user.email)).at(-1)?.subject).toMatch(/brisanj/i);
    const row = await app.prisma.projectContact.findUniqueOrThrow({
      where: { projectId: project.id },
    });
    expect(row.phone).toBeNull();

    expect((await owner.failing('POST', '/projects', { contact: CONTACT })).code).toBe(
      'DELETION_REQUESTED',
    );
  });

  it('can be undone, but the phone number has to be published again', async () => {
    const { owner, project } = await scenario.published(admin);
    await owner.post('/users/me/deletion', { password: PASSWORD });
    const back = await owner.delete<SessionUser>('/users/me/deletion');
    expect(back).toMatchObject({ status: 'ACTIVE', deletionScheduledFor: null });
    const page = await app.client().get<{ contact: unknown }>(`/projects/${project.slug}`);
    expect(page.contact).toMatchObject({ hasPublicPhone: false });
    expect((await owner.failing('DELETE', '/users/me/deletion')).code).toBe('NOT_REQUESTED');
  });

  it('is not possible for administrators', async () => {
    expect((await admin.failing('POST', '/users/me/deletion', { password: PASSWORD })).status).toBe(
      403,
    );
  });
});

describe('erasing an account after the waiting period', () => {
  const makeDue = (id: string) =>
    app.prisma.user.update({
      where: { id },
      data: { status: 'DELETION_REQUESTED', deletionScheduledFor: daysAgo(1) },
    });
  const erase = () => app.app.get(AccountErasureService).eraseDue();

  it('removes the person, the projects and the files', async () => {
    const { user, project, material } = await scenario.published(admin);
    const donorEmail = 'ceka-odgovor@example.org';
    await app
      .client()
      .post(`/requirements/${material.id}/offers`, scenario.offer({ email: donorEmail }));
    const { storageKey } = await app.prisma.projectImage.findFirstOrThrow({
      where: { projectId: project.id },
    });
    const report = { projectId: project.id, reason: 'OTHER' as const };
    const [handledReport, openReport] = await Promise.all([
      app.prisma.abuseReport.create({
        data: { ...report, description: 'Obrađena', status: 'DISMISSED', handledAt: new Date() },
      }),
      app.prisma.abuseReport.create({ data: { ...report, description: 'Neobrađena' } }),
    ]);
    await app.mailFor(user.email);
    await makeDue(user.id);
    expect(await erase()).toBe(1);

    const where = { projectId: project.id };
    const remaining = await Promise.all([
      app.prisma.user.count({ where: { id: user.id } }),
      app.prisma.reconstructionProject.count({ where: { id: project.id } }),
      app.prisma.requirement.count({ where }),
      app.prisma.assistanceOffer.count({ where }),
      app.prisma.projectContact.count({ where }),
      app.prisma.consentRecord.count({ where: { OR: [{ userId: user.id }, where] } }),
      app.prisma.session.count({ where: { userId: user.id } }),
      app.prisma.familyProfile.count({ where: { userId: user.id } }),
      app.prisma.notification.count({ where: { userId: user.id } }),
    ]);
    expect(remaining).toEqual(remaining.map(() => 0));
    expect(await readdir(join(app.uploadDir, storageKey.slice(0, 2)))).not.toContain(storageKey);
    // Reports about this family go as well, except for what nobody has looked into yet.
    const reports = await app.prisma.abuseReport.findMany({
      where: { id: { in: [handledReport.id, openReport.id] } },
    });
    expect(reports).toMatchObject([{ id: openReport.id, projectId: null }]);

    const last = (await app.mailFor(user.email)).at(-1);
    expect(last?.subject).toMatch(/obrisan/i);
    expect((await app.mailFor(donorEmail)).at(-1)?.subject).toMatch(/više nije potrebna/);
    const entry = await app.prisma.auditLog.findFirstOrThrow({
      where: { action: 'ACCOUNT_ERASED', entityId: user.id },
    });
    expect(JSON.stringify({ ...entry, id: null })).not.toContain(user.email);

    // The address is free again.
    await app.client().post('/auth/register', {
      accountType: 'DONOR',
      displayName: 'Ponovo Ovde',
      email: user.email,
      password: PASSWORD,
      acceptTerms: true,
      acceptPrivacy: true,
    });
  });

  it('keeps the help a donor gave, without saying who gave it', async () => {
    const { owner, user: family, project, material, service } = await scenario.published(admin);
    const { client: donor, user } = await scenario.signUp('DONOR');
    await donor.post(`/requirements/${material.id}/offers`, scenario.offer());
    await donor.post(`/requirements/${service.id}/offers`, scenario.offer());
    const offers = await scenario.offers(owner, project.id);
    const promised = offers.find(({ requirement }) => requirement.id === service.id);
    await owner.post(`/offers/${promised?.id}/respond`, { action: 'ACCEPT' });
    await owner.post(
      `/requirements/${material.id}/contributions`,
      scenario.delivery(2, {
        offerId: offers.find(({ requirement }) => requirement.id === material.id)?.id,
        donorLabel: 'Petar Donator',
      }),
    );
    await makeDue(user.id);
    await erase();
    // The family was counting on the accepted offer.
    expect((await app.mailFor(family.email)).at(-1)?.subject).toMatch(/^Otkazana je ponuda/);

    const { items } = await owner.get<Paginated<OwnerContribution>>(
      `/projects/${project.id}/contributions`,
    );
    expect(items).toMatchObject([{ quantity: 2, donorLabel: null, status: 'CONFIRMED' }]);
    const left = await app.prisma.assistanceOffer.findMany({ where: { projectId: project.id } });
    expect(left.map(({ status }) => status).sort()).toEqual(['CANCELLED', 'FULFILLED']);
    for (const offer of left) {
      expect(offer).toMatchObject({
        donorUserId: null,
        donorName: 'Anonimno',
        donorPhone: null,
        donorEmail: null,
      });
    }
    // Nothing is left in them that would help the family, so they are no longer listed.
    expect(await scenario.offers(owner, project.id)).toEqual([]);
    const managed = await owner.get<OwnerProject>(`/projects/${project.id}/manage`);
    expect(managed.requirements.find(({ id }) => id === material.id)?.confirmedQuantity).toBe(2);
  });

  it('leaves everybody alone whose time has not come', async () => {
    const { client } = await scenario.signUp();
    await client.post('/users/me/deletion', { password: PASSWORD });
    expect(await erase()).toBe(0);
    await client.get('/auth/me');
  });

  it('continues with the others when one account cannot be erased', async () => {
    const { user: stuck } = await scenario.signUp();
    const { user: other } = await scenario.signUp();
    await app.prisma.$executeRawUnsafe(`
      CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF OLD.id = '${stuck.id}' THEN RAISE EXCEPTION 'simulated failure'; END IF;
        RETURN OLD;
      END $$`);
    await app.prisma.$executeRawUnsafe(
      'CREATE TRIGGER refuse BEFORE DELETE ON "User" FOR EACH ROW EXECUTE FUNCTION refuse()',
    );
    await app.prisma.user.update({
      where: { id: stuck.id },
      data: { status: 'DELETION_REQUESTED', deletionScheduledFor: daysAgo(5) },
    });
    await makeDue(other.id);
    expect(await erase()).toBe(1);
    expect(await app.prisma.user.count({ where: { id: other.id } })).toBe(0);
    // The failed one is untouched and will be tried again in an hour.
    expect(await app.prisma.user.count({ where: { id: stuck.id } })).toBe(1);
    await app.prisma.$executeRawUnsafe('DROP TRIGGER refuse ON "User"');
    expect(await erase()).toBe(1);
  });
});

describe('cleaning up', () => {
  const maintenance = () => app.app.get(MaintenanceService);

  it('forgets who was behind offers that were closed long ago', async () => {
    const { owner, project, material } = await scenario.published(admin);
    for (const name of ['Davni Donator', 'Skorašnji Donator', 'Otvoreni Donator']) {
      await app
        .client()
        .post(`/requirements/${material.id}/offers`, scenario.offer({ donorName: name }));
    }
    for (const offer of await scenario.offers(owner, project.id)) {
      if (offer.donorName === 'Otvoreni Donator') continue;
      await owner.post(`/offers/${offer.id}/respond`, { action: 'DECLINE' });
      const closedAt = daysAgo(offer.donorName === 'Davni Donator' ? 91 : 89);
      await app.prisma.assistanceOffer.update({ where: { id: offer.id }, data: { closedAt } });
    }
    expect(await maintenance().anonymizeClosedOffers()).toBe(1);
    const offers = await app.prisma.assistanceOffer.findMany({ where: { projectId: project.id } });
    expect(offers.map(({ donorName }) => donorName).sort()).toEqual([
      'Anonimno',
      'Otvoreni Donator',
      'Skorašnji Donator',
    ]);
    const old = offers.find(({ donorName }) => donorName === 'Anonimno');
    expect(old).toMatchObject({ donorPhone: null, donorEmail: null, cancelTokenHash: null });
  });

  it('closes offers that nobody has touched for a year, and forgets who sent them', async () => {
    const { owner, project, material } = await scenario.published(admin);
    for (const donorName of ['Zaboravljeni Donator', 'Dogovoreni Donator', 'Novi Donator']) {
      await app.client().post(`/requirements/${material.id}/offers`, scenario.offer({ donorName }));
    }
    const offers = await scenario.offers(owner, project.id);
    const idOf = (name: string) => offers.find(({ donorName }) => donorName === name)?.id ?? '';
    await owner.post(`/offers/${idOf('Dogovoreni Donator')}/respond`, { action: 'ACCEPT' });
    for (const [name, days] of [
      ['Zaboravljeni Donator', 366],
      ['Dogovoreni Donator', 366],
      ['Novi Donator', 364],
    ] as const) {
      await app.prisma.assistanceOffer.update({
        where: { id: idOf(name) },
        data: { updatedAt: daysAgo(days) },
      });
    }
    expect(await maintenance().closeForgottenOffers()).toBe(2);
    const left = await app.prisma.assistanceOffer.findMany({
      where: { projectId: project.id },
      orderBy: { updatedAt: 'desc' },
    });
    expect(left.map(({ donorName, status }) => `${donorName}: ${status}`).sort()).toEqual([
      'Anonimno: CANCELLED',
      'Anonimno: CANCELLED',
      'Novi Donator: SUBMITTED',
    ]);
    const forgotten = left.filter(({ donorName }) => donorName === 'Anonimno');
    for (const offer of forgotten) {
      expect(offer).toMatchObject({ donorPhone: null, donorEmail: null, cancelTokenHash: null });
      expect(offer.closedAt).not.toBeNull();
    }
    // The family sees only the offer that can still turn into help.
    expect(await scenario.offers(owner, project.id)).toMatchObject([{ donorName: 'Novi Donator' }]);
  });

  it('deletes expired tokens, sessions, messages and contacts of reporters', async () => {
    const { user } = await scenario.signUp();
    await app.mailFor(user.email);
    await app.client().post('/auth/forgot-password', { email: user.email });
    await app.mailFor(user.email);
    await app.prisma.userToken.updateMany({
      where: { userId: user.id },
      data: { expiresAt: daysAgo(8) },
    });
    await app.prisma.session.updateMany({
      where: { userId: user.id },
      data: { revokedAt: daysAgo(31) },
    });
    await app.prisma.notification.updateMany({
      where: { userId: user.id },
      data: { sentAt: daysAgo(8) },
    });
    const report = (description: string, handledAt: Date | null) =>
      app.prisma.abuseReport.create({
        data: {
          reason: 'OTHER',
          description,
          reporterContact: 'svedok@example.com',
          status: handledAt ? 'RESOLVED' : 'OPEN',
          handledAt,
          createdAt: daysAgo(400),
        },
      });
    const reports = await Promise.all([
      report('Obrađena pre mesec dana', daysAgo(31)),
      report('Obrađena pre više od godinu dana', daysAgo(366)),
      report('Još nije obrađena', null),
    ]);
    await maintenance().purgeExpired();
    const where = { userId: user.id };
    expect(
      await Promise.all([
        app.prisma.userToken.count({ where }),
        app.prisma.session.count({ where }),
        app.prisma.notification.count({ where }),
      ]),
    ).toEqual([0, 0, 0]);
    const kept = await app.prisma.abuseReport.findMany({
      where: { id: { in: reports.map(({ id }) => id) } },
      orderBy: { description: 'asc' },
    });
    expect(kept).toMatchObject([
      { description: 'Još nije obrađena', reporterContact: 'svedok@example.com' },
      { description: 'Obrađena pre mesec dana', reporterContact: null },
    ]);
  });

  it('removes photographs that no project knows, but not fresh ones', async () => {
    const { client: owner } = await scenario.signUp();
    const { id } = await owner.post<OwnerProject>('/projects', { contact: CONTACT });
    await owner.upload(`/projects/${id}/images`, await photograph());
    const known = await app.prisma.projectImage.findFirstOrThrow({ where: { projectId: id } });
    const orphan = `ab${crypto.randomUUID().slice(2)}`;
    const fresh = `ab${crypto.randomUUID().slice(2)}`;
    for (const key of [orphan, fresh]) {
      await mkdir(join(app.uploadDir, 'ab', key), { recursive: true });
    }
    const knownPath = join(app.uploadDir, known.storageKey.slice(0, 2), known.storageKey);
    await utimes(knownPath, daysAgo(3), daysAgo(3));
    await utimes(join(app.uploadDir, 'ab', orphan), daysAgo(3), daysAgo(3));

    expect(await maintenance().removeOrphanedImages()).toBe(1);
    expect(await readdir(join(app.uploadDir, 'ab'))).toContain(fresh);
    expect(await readdir(join(app.uploadDir, 'ab'))).not.toContain(orphan);
    expect((await readdir(knownPath)).length).toBeGreaterThan(0);
  });
});
