import type {
  DonorOffer,
  OwnerOffer,
  OwnerProject,
  Paginated,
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

describe('offering help without an account', () => {
  it('reaches the family and changes nothing else', async () => {
    const { owner, user, project, material } = await scenario.published(admin);
    const { status, body } = await app
      .client()
      .request('POST', `/requirements/${material.id}/offers`, {
        body: scenario.offer({ phone: '064 111 22 33', quantity: 4, availability: 'vikendom' }),
      });
    expect(status).toBe(204);
    expect(body).toBeUndefined();

    const [offer] = await scenario.offers(owner, project.id);
    expect(offer).toMatchObject({
      status: 'SUBMITTED',
      donorName: 'Petar Donator',
      donorPhoneDisplay: '064 111 2233',
      quantity: 4,
      remainingQuantity: 10,
      availability: 'vikendom',
    });
    const mail = (await app.mailFor(user.email)).at(-1);
    expect(mail?.text).toContain('Petar Donator');
    expect(mail?.text).toContain('064 111 2233');

    // An offer is a message, not a delivery.
    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    const need = page.requirements.find(({ id }) => id === material.id);
    expect(need).toMatchObject({ status: 'OPEN', confirmedQuantity: 0, remainingQuantity: 10 });
    expect(page.updates.map(({ type }) => type)).toEqual(['PROJECT_PUBLISHED']);
    expect(JSON.stringify(page)).not.toContain('Petar');
  });

  it.each([
    ['without any contact', { phone: undefined, email: undefined }, 'phone'],
    ['without consent', { privacyConsent: false as unknown as true }, 'privacyConsent'],
    ['with half a window', { quantity: 1.5 }, 'quantity'],
    ['with a bank account', { message: 'Uplatite na 160-5100123456789-12' }, 'message'],
    ['when a program filled in the hidden field', { trap: 'http://' }, 'trap'],
  ])('is refused %s', async (_name, overrides, path) => {
    const { material } = await scenario.published(admin);
    const error = await app
      .client()
      .failing('POST', `/requirements/${material.id}/offers`, scenario.offer(overrides));
    expect(error.status).toBe(400);
    expect(error.errors?.map((detail) => detail.path)).toContain(path);
  });

  it('is accepted once per person and need', async () => {
    const { material, service } = await scenario.published(admin);
    const visitor = app.client();
    const offer = scenario.offer({ phone: '064 222 33 44' });
    await visitor.post(`/requirements/${material.id}/offers`, offer);
    const again = await visitor.failing('POST', `/requirements/${material.id}/offers`, {
      ...offer,
      phone: '+381 64 222 33 44',
    });
    expect(again.code).toBe('OFFER_EXISTS');
    await visitor.post(`/requirements/${service.id}/offers`, offer);
  });

  it('is limited per address', async () => {
    const visitor = app.client();
    const statuses: number[] = [];
    for (let index = 0; index < 25; index += 1) {
      const { status } = await visitor.request(
        'POST',
        '/requirements/00000000-0000-4000-8000-000000000000/offers',
        { body: scenario.offer() },
      );
      statuses.push(status);
    }
    expect(statuses[0]).toBe(404);
    expect(statuses.at(-1)).toBe(429);
  });

  it('can be taken back with the link from the confirmation', async () => {
    const { owner, project, material, user } = await scenario.published(admin);
    const email = `donator-${project.slug}@example.com`;
    await app.client().post(`/requirements/${material.id}/offers`, scenario.offer({ email }));
    const token = await app.tokenFor(email, '/otkazi-ponudu');
    const [offer] = await scenario.offers(owner, project.id);
    await owner.post(`/offers/${offer?.id}/respond`, { action: 'ACCEPT' });

    const visitor = app.client();
    await visitor.post('/offers/cancel', { token });
    expect((await scenario.offers(owner, project.id))[0]?.status).toBe('CANCELLED');
    // The family had counted on it.
    expect((await app.mailFor(user.email)).at(-1)?.text).toContain('Petar Donator');
    expect((await visitor.failing('POST', '/offers/cancel', { token })).code).toBe('INVALID_TOKEN');
  });
});

describe('answering an offer', () => {
  const offered = async () => {
    const published = await scenario.published(admin);
    const email = `odgovor-${published.project.slug}@example.com`;
    await app
      .client()
      .post(`/requirements/${published.material.id}/offers`, scenario.offer({ email }));
    const [offer] = await scenario.offers(published.owner, published.project.id);
    return { ...published, email, offer: offer! };
  };

  it('tells the donor, and still changes no quantities', async () => {
    const { owner, project, material, email, offer } = await offered();
    const accepted = await owner.post<OwnerOffer>(`/offers/${offer.id}/respond`, {
      action: 'ACCEPT',
    });
    expect(accepted.status).toBe('ACCEPTED');
    const scheduled = await owner.post<OwnerOffer>(`/offers/${offer.id}/respond`, {
      action: 'SCHEDULE',
      scheduledFor: 'subota u 10 časova',
    });
    expect(scheduled).toMatchObject({ status: 'SCHEDULED', scheduledFor: 'subota u 10 časova' });
    expect((await app.mailFor(email)).at(-1)?.text).toContain('subota u 10 časova');

    const managed = await owner.get<OwnerProject>(`/projects/${project.id}/manage`);
    expect(managed.requirements.find(({ id }) => id === material.id)?.confirmedQuantity).toBe(0);
  });

  it('never sends the family’s phone number by e-mail', async () => {
    const { owner, email, offer } = await offered();
    await owner.post(`/offers/${offer.id}/respond`, { action: 'ACCEPT' });
    for (const { text, html } of await app.mailFor(email)) {
      expect(text + html).not.toMatch(/60\s?000\s?001/);
    }
  });

  it('can be a polite no, after which nothing more can be done', async () => {
    const { owner, email, offer } = await offered();
    const reason = 'Hvala, prozore smo u međuvremenu dobili.';
    await owner.post(`/offers/${offer.id}/respond`, { action: 'DECLINE', reason });
    expect((await app.mailFor(email)).at(-1)?.text).toContain(reason);
    expect(
      (await owner.failing('POST', `/offers/${offer.id}/respond`, { action: 'ACCEPT' })).code,
    ).toBe('OFFER_CLOSED');
  });

  it('is fulfilled when everything that was offered has arrived', async () => {
    const { owner, project, material, offer } = await offered();
    await owner.post(`/offers/${offer.id}/respond`, { action: 'ACCEPT' });
    const path = `/requirements/${material.id}/contributions`;
    await owner.post(path, scenario.delivery(1, { offerId: offer.id }));
    expect((await scenario.offers(owner, project.id))[0]?.status).toBe('ACCEPTED');
    await owner.post(path, scenario.delivery(1, { offerId: offer.id }));
    expect((await scenario.offers(owner, project.id))[0]).toMatchObject({
      status: 'FULFILLED',
      remainingQuantity: 8,
    });
    expect(
      (await owner.failing('POST', path, scenario.delivery(1, { offerId: offer.id }))).status,
    ).toBe(400);
  });

  it('is only for the family that received it', async () => {
    const { offer, project } = await offered();
    const { client: stranger } = await scenario.signUp();
    const respond = { action: 'ACCEPT' };
    expect((await stranger.failing('POST', `/offers/${offer.id}/respond`, respond)).status).toBe(
      404,
    );
    expect((await stranger.failing('GET', `/projects/${project.id}/offers`)).status).toBe(404);
    // Administrators don't stand between donors and families, and don't see donors' numbers.
    expect((await admin.failing('GET', `/projects/${project.id}/offers`)).status).toBe(404);
    expect(JSON.stringify(await admin.get(`/admin/projects/${project.id}`))).not.toContain(
      offer.donorName,
    );
  });
});

describe('donors with an account', () => {
  it('see their offers and what was confirmed', async () => {
    const { owner, project, material } = await scenario.published(admin);
    const { client: donor } = await scenario.signUp('DONOR');
    await donor.post(`/requirements/${material.id}/offers`, scenario.offer({ quantity: 5 }));
    const [received] = await scenario.offers(owner, project.id);
    await owner.post(
      `/requirements/${material.id}/contributions`,
      scenario.delivery(3, { offerId: received?.id }),
    );

    const { items } = await donor.get<Paginated<DonorOffer>>('/offers/mine');
    expect(items).toMatchObject([
      { quantity: 5, confirmedQuantity: 3, project: { slug: project.slug } },
    ]);
    await owner.post(`/projects/${project.id}/transition`, { action: 'UNPUBLISH' });
    const after = await donor.get<Paginated<DonorOffer>>('/offers/mine');
    expect(after.items[0]?.project.slug).toBeNull();
  });

  it('can cancel their own offers only', async () => {
    const { owner, project, material } = await scenario.published(admin);
    const { client: donor } = await scenario.signUp('DONOR');
    const { client: stranger } = await scenario.signUp('DONOR');
    await donor.post(`/requirements/${material.id}/offers`, scenario.offer());
    const [offer] = await scenario.offers(owner, project.id);
    expect((await stranger.failing('POST', `/offers/${offer?.id}/cancel`)).status).toBe(404);
    await donor.post(`/offers/${offer?.id}/cancel`);
    expect((await donor.failing('POST', `/offers/${offer?.id}/cancel`)).code).toBe('OFFER_CLOSED');
  });

  it('cannot offer help to themselves', async () => {
    const { owner, material } = await scenario.published(admin);
    expect(
      (await owner.failing('POST', `/requirements/${material.id}/offers`, scenario.offer())).code,
    ).toBe('OWN_PROJECT');
  });
});

describe('when the mail server is down', () => {
  it('nothing is lost: the offer stands and the message is sent later', async () => {
    const { owner, user, project, material } = await scenario.published(admin);
    await app.mailFor(user.email);
    app.mailbox.broken = true;
    await app.client().post(`/requirements/${material.id}/offers`, scenario.offer());
    const before = (await app.mailFor(user.email)).length;
    expect(await scenario.offers(owner, project.id)).toHaveLength(1);

    const failed = await app.prisma.notification.findFirstOrThrow({
      where: { userId: user.id, type: 'OFFER_RECEIVED' },
    });
    expect(failed).toMatchObject({ status: 'PENDING', attempts: 1 });
    // The address of the recipient doesn't belong in an error message.
    expect(failed.lastError).not.toContain('@');

    app.mailbox.broken = false;
    await app.prisma.notification.update({
      where: { id: failed.id },
      data: { nextAttemptAt: new Date(Date.now() - 60_000) },
    });
    expect(await app.mailFor(user.email)).toHaveLength(before + 1);
  });

  it('sends messages in the order in which things happened', async () => {
    const recipientEmail = 'redosled@example.com';
    const start = Date.now() - 60_000;
    const positions = Array.from({ length: 12 }, (_, index) => index);
    // Written in the opposite order, so that the place in the table says nothing.
    for (const position of [...positions].reverse()) {
      await app.prisma.notification.create({
        data: {
          type: 'OFFER_NOT_NEEDED',
          recipientEmail,
          payload: { projectTitle: `Projekat ${position}`, requirementTitle: 'Crep' },
          createdAt: new Date(start + position * 1000),
        },
      });
    }
    const texts = (await app.mailFor(recipientEmail)).map(({ text }) => text);
    expect(texts.map((text) => Number(/Projekat (\d+)/.exec(text)?.[1]))).toEqual(positions);
  });
});
