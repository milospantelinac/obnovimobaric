import type { AdminOverview, AdminWaitingOffers, UserProfile } from '@obnovimo/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RemindersService } from '../../src/reminders/reminders.service.js';
import { startApp, type TestApp } from '../support/app.js';
import type { Client } from '../support/client.js';
import { Scenario } from '../support/scenario.js';

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number): Date => new Date(Date.now() - days * DAY);

let app: TestApp;
let scenario: Scenario;
let admin: Client;

beforeAll(async () => {
  app = await startApp({ CONTACT_EMAIL: 'kontakt@example.org' });
  scenario = new Scenario(app);
  admin = (await scenario.admin()).client;
});
afterAll(() => app.close());
// Each test speaks only about its own family.
beforeEach(async () => {
  await app.prisma.user.updateMany({ data: { remindersEnabled: false } });
});

function send(limit?: number): Promise<number> {
  return app.prisma.$transaction((tx) => app.app.get(RemindersService).send(tx, limit));
}
async function reminders(address: string): Promise<string[]> {
  return (await app.mailFor(address))
    .map(({ subject }) => subject)
    .filter((subject) => /čeka|stiglo\?|još nije poslata/.test(subject));
}
/** As if the last reminder had been sent long ago. */
async function forget(userId: string): Promise<void> {
  await app.prisma.notification.deleteMany({ where: { userId } });
}

describe('an offer without an answer', () => {
  it('is mentioned once, after two days', async () => {
    const { user, project, material, service } = await scenario.published(admin);
    const visitor = app.client();
    await visitor.post(`/requirements/${material.id}/offers`, scenario.offer());
    await visitor.post(
      `/requirements/${service.id}/offers`,
      scenario.offer({ donorName: 'Ana Majstor', quantity: undefined }),
    );
    expect(await send()).toBe(0);

    await app.prisma.assistanceOffer.updateMany({
      where: { projectId: project.id },
      data: { createdAt: daysAgo(3) },
    });
    const before = await app.prisma.assistanceOffer.findFirstOrThrow({
      where: { projectId: project.id },
    });
    expect(await send()).toBe(1);
    expect(await reminders(user.email)).toEqual(['Vaš odgovor čekaju 2 ponude | Obnovimo Barič']);
    const mail = (await app.mailFor(user.email)).at(-1);
    expect(mail?.text).toContain('Petar Donator, za „PVC prozori”');
    expect(mail?.text).toContain(`/nalog/projekti/${project.id}/ponude`);

    // The day after which a donor's data is deleted doesn't move.
    const after = await app.prisma.assistanceOffer.findUniqueOrThrow({ where: { id: before.id } });
    expect(after.remindedAt).not.toBeNull();
    expect(after.updatedAt).toEqual(before.updatedAt);

    await forget(user.id);
    expect(await send()).toBe(0);
  });

  it('isn’t mentioned once the family has answered', async () => {
    const { owner, project, material } = await scenario.published(admin);
    await app.client().post(`/requirements/${material.id}/offers`, scenario.offer());
    await app.prisma.assistanceOffer.updateMany({
      where: { projectId: project.id },
      data: { createdAt: daysAgo(3) },
    });
    const [offer] = await scenario.offers(owner, project.id);
    await owner.post(`/offers/${offer?.id}/respond`, { action: 'ACCEPT' });
    expect(await send()).toBe(0);
  });

  it('is on the list for administrators, without the donor', async () => {
    const { user, project, material } = await scenario.published(admin);
    await app.client().post(`/requirements/${material.id}/offers`, scenario.offer());
    const mine = async (): Promise<AdminWaitingOffers | undefined> =>
      (await admin.get<AdminWaitingOffers[]>('/admin/waiting-offers')).find(
        (row) => row.project.id === project.id,
      );
    expect(await mine()).toBeUndefined();
    const { waitingOffers } = await admin.get<AdminOverview>('/admin/overview');

    await app.prisma.assistanceOffer.updateMany({
      where: { projectId: project.id },
      data: { createdAt: daysAgo(3) },
    });
    const row = await mine();
    expect(row).toMatchObject({ offerCount: 1, remindedAt: null, owner: { email: user.email } });
    expect(JSON.stringify(row)).not.toContain('Petar');
    expect((await admin.get<AdminOverview>('/admin/overview')).waitingOffers).toBe(
      waitingOffers + 1,
    );
    expect((await app.client().failing('GET', '/admin/waiting-offers')).status).toBe(401);
  });
});

describe('"Da li je nešto stiglo?"', () => {
  it('is asked every two weeks, as long as something is missing', async () => {
    const { owner, user, project, material, service } = await scenario.published(admin);
    expect(await send()).toBe(0);
    const published = (days: number) =>
      app.prisma.reconstructionProject.update({
        where: { id: project.id },
        data: { publishedAt: daysAgo(days) },
      });
    await published(15);
    expect(await send()).toBe(1);
    const mail = (await app.mailFor(user.email)).at(-1);
    expect(mail?.subject).toContain('Da li je nešto stiglo?');
    expect(mail?.text).toContain('- PVC prozori: 10 komada');
    expect(mail?.text).toContain(`/nalog/projekti/${project.id}/stiglo`);

    await forget(user.id);
    expect(await send()).toBe(0);
    const askedAt = (days: number) =>
      app.prisma.reconstructionProject.update({
        where: { id: project.id },
        data: { helpAskedAt: daysAgo(days) },
      });
    await askedAt(15);
    expect(await send()).toBe(1);

    // Whoever has just confirmed something doesn't have to be asked.
    await forget(user.id);
    await askedAt(15);
    await owner.post(`/requirements/${material.id}/contributions`, scenario.delivery(10));
    expect(await send()).toBe(0);

    await app.prisma.contribution.updateMany({
      where: { projectId: project.id },
      data: { confirmedAt: daysAgo(20) },
    });
    await owner.post(`/requirements/${service.id}/cancel`);
    expect(await send()).toBe(0);
  });
});

describe('an unfinished application', () => {
  it('is mentioned once, and only if there is nothing else', async () => {
    const { client, user } = await scenario.signUp();
    const { id } = await scenario.draft(client);
    expect(await send()).toBe(0);
    await app.prisma.reconstructionProject.update({
      where: { id },
      data: { updatedAt: daysAgo(4) },
    });
    expect(await send()).toBe(1);
    const mail = (await app.mailFor(user.email)).at(-1);
    expect(mail?.text).toContain(`/prijavi-stetu/${id}`);
    expect(mail?.text).toContain('kontakt@example.org');
    await forget(user.id);
    expect(await send()).toBe(0);
  });
});

describe('reminders', () => {
  async function waiting() {
    const family = await scenario.published(admin);
    await app.prisma.reconstructionProject.update({
      where: { id: family.project.id },
      data: { publishedAt: daysAgo(20) },
    });
    await app.client().post(`/requirements/${family.material.id}/offers`, scenario.offer());
    await app.prisma.assistanceOffer.updateMany({
      where: { projectId: family.project.id },
      data: { createdAt: daysAgo(5) },
    });
    return family;
  }

  it('come one at a time', async () => {
    const { user } = await waiting();
    expect(await send()).toBe(1);
    expect(await send()).toBe(0);
    expect(await reminders(user.email)).toHaveLength(1);
    // The other question follows some days later.
    await forget(user.id);
    expect(await send()).toBe(1);
    expect((await reminders(user.email)).at(-1)).toContain('stiglo');
  });

  it('can be switched off', async () => {
    const { owner, user } = await waiting();
    expect(await owner.get<UserProfile>('/users/me')).toMatchObject({ remindersEnabled: true });
    expect(await owner.put('/users/me/reminders', { enabled: false })).toMatchObject({
      remindersEnabled: false,
    });
    expect(await send()).toBe(0);
    expect(await reminders(user.email)).toEqual([]);
  });

  it('are never sent to an address that nobody confirmed, or to an account that is leaving', async () => {
    const unconfirmed = await waiting();
    await app.prisma.user.update({
      where: { id: unconfirmed.user.id },
      data: { emailVerifiedAt: null },
    });
    const leaving = await waiting();
    await app.prisma.user.update({
      where: { id: leaving.user.id },
      data: { status: 'DELETION_REQUESTED' },
    });
    expect(await send()).toBe(0);
  });

  it('don’t go to everybody on the same day', async () => {
    await waiting();
    await waiting();
    await waiting();
    expect(await send(2)).toBe(2);
    expect(await send(2)).toBe(1);
  });

  it('stay off until somebody turns them on', async () => {
    const { user } = await waiting();
    await app.app.get(RemindersService).daily();
    expect(await reminders(user.email)).toEqual([]);
  });
});
