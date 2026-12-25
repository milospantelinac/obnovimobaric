import type {
  AdminProject,
  OwnerProject,
  OwnerProjectSummary,
  OwnerProjectUpdate,
  Paginated,
  ProjectCard,
  ProjectDetail,
  PublicProjectUpdate,
  PublicStatistics,
  SitemapEntry,
} from '@obnovimo/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app.js';
import type { Client } from '../support/client.js';
import { CONTACT, PHONE, Scenario } from '../support/scenario.js';

let app: TestApp;
let scenario: Scenario;
let admin: Client;

beforeAll(async () => {
  app = await startApp();
  scenario = new Scenario(app);
  admin = (await scenario.admin()).client;
});
afterAll(() => app.close());

const isListed = async (id: string, query = '') => {
  const { items } = await app.client().get<Paginated<ProjectCard>>(`/projects?pageSize=50${query}`);
  return items.some((project) => project.id === id);
};

describe('creating a project', () => {
  it('starts with the contact step and can be filled in later', async () => {
    const { client: owner } = await scenario.signUp();
    const draft = await owner.post<OwnerProject>('/projects', { contact: CONTACT });
    expect(draft).toMatchObject({
      status: 'DRAFT',
      title: 'Pomoć u obnovi porodične kuće',
      publishedAt: null,
      contact: { displayName: 'Porodica Test', isPublic: true, phone: PHONE },
    });
    expect(draft.submissionIssues.map(({ step }) => step)).toEqual(
      expect.arrayContaining(['damage', 'materials']),
    );

    // A half-finished step can be saved, too.
    const saved = await owner.put<OwnerProject>(
      `/projects/${draft.id}`,
      await scenario.details({ description: 'Još pišem', damageTypes: [] }),
    );
    expect(saved.description).toBe('Još pišem');
  });

  it('is invisible to everybody else until it has been approved', async () => {
    const { client: owner } = await scenario.signUp();
    const { id, slug, images } = await scenario.draft(owner);
    const visitor = app.client();
    for (const key of [id, slug]) {
      expect((await visitor.failing('GET', `/projects/${key}`)).status).toBe(404);
    }
    expect((await visitor.failing('GET', `/media/${images[0]?.id}/small`)).status).toBe(404);
    expect(await isListed(id)).toBe(false);

    await scenario.submit(owner, id);
    expect((await visitor.failing('GET', `/projects/${id}`)).status).toBe(404);
    expect(await isListed(id)).toBe(false);
  });

  it('refuses an exact address, also when it hides in the description of the place', async () => {
    const { client: owner } = await scenario.signUp();
    const { id } = await scenario.draft(owner);
    for (const approximateLocation of ['Savska 12', 'Savska broj dvanaest', 'kod kuće br. 5']) {
      const error = await owner.failing(
        'PUT',
        `/projects/${id}`,
        await scenario.details({ approximateLocation }),
      );
      expect(error.errors?.[0]?.path).toBe('approximateLocation');
    }
  });

  it.each([
    ['a bank account', 'Uplate možete slati na račun 160-5100123456789-12, hvala svima na pomoći.'],
    [
      'a payment service',
      'Ko želi da pomogne novcem može preko PayPal naloga, hvala unapred svima.',
    ],
    ['a phone number', 'Pozovite nas na 064 123 45 67, u kući smo ceo dan i uvek se javljamo.'],
    ['an e-mail address', 'Pišite nam na porodica@example.com i odgovorićemo Vam što pre možemo.'],
  ])('refuses %s in public text', async (_name, description) => {
    const { client: owner } = await scenario.signUp();
    const { id } = await scenario.draft(owner);
    const error = await owner.failing(
      'PUT',
      `/projects/${id}`,
      await scenario.details({ description }),
    );
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' });
  });

  it('is limited to a few projects per family', async () => {
    const { client: owner } = await scenario.signUp();
    for (let index = 0; index < 5; index += 1) {
      await owner.post('/projects', { contact: CONTACT });
    }
    expect((await owner.failing('POST', '/projects', { contact: CONTACT })).status).toBe(409);
  });
});

describe('submitting for review', () => {
  it('needs a verified address, consent and at least one need', async () => {
    const { client: owner, user } = await scenario.signUp('FAMILY', { verified: false });
    const { id } = await scenario.draft(owner, { needs: false });
    const submit = { action: 'SUBMIT', publicationConsent: true };

    const incomplete = await owner.failing('POST', `/projects/${id}/transition`, submit);
    expect(incomplete).toMatchObject({ status: 400, code: 'PROJECT_INCOMPLETE' });
    expect(incomplete.errors?.map(({ path }) => path)).toEqual(
      expect.arrayContaining(['materials', 'account']),
    );

    await scenario.material(owner, id);
    await owner.post('/auth/verify-email', {
      token: await app.tokenFor(user.email, '/potvrda-adrese'),
    });
    const noConsent = await owner.failing('POST', `/projects/${id}/transition`, {
      action: 'SUBMIT',
    });
    expect(noConsent.errors?.[0]?.path).toBe('publicationConsent');

    const submitted = await owner.post<OwnerProject>(`/projects/${id}/transition`, submit);
    expect(submitted).toMatchObject({ status: 'PENDING_REVIEW', publicationConsent: true });
    const consent = await app.prisma.consentRecord.findFirst({
      where: { projectId: id, type: 'PUBLIC_PROJECT', withdrawnAt: null },
    });
    expect(consent).not.toBeNull();
  });

  it('freezes the project until the decision, unless the family withdraws it', async () => {
    const { client: owner } = await scenario.signUp();
    const { id } = await scenario.draft(owner);
    await scenario.submit(owner, id);
    const change = await scenario.details({ title: 'Nešto sasvim drugo' });
    expect((await owner.failing('PUT', `/projects/${id}`, change)).status).toBe(409);

    await owner.post(`/projects/${id}/transition`, { action: 'WITHDRAW' });
    await owner.put(`/projects/${id}`, change);
  });
});

describe('review', () => {
  it('publishes an approved project and tells the family', async () => {
    const { owner, user, project } = await scenario.published(admin);
    expect(project).toMatchObject({ status: 'PUBLISHED', moderationStatus: 'APPROVED' });
    expect(project.slug).toMatch(/^obnova-krova-i-prozora-[a-z0-9]{5}$/);

    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.title).toBe('Obnova krova i prozora');
    expect(page.reviewedAt).not.toBeNull();
    expect(page.damageVerification.status).toBe('NOT_VERIFIED');
    expect(page.updates.map(({ type }) => type)).toEqual(['PROJECT_PUBLISHED']);
    expect(await isListed(project.id)).toBe(true);

    const mail = (await app.mailFor(user.email)).at(-1);
    expect(mail?.text).toContain(`/projekti/${project.slug}`);
    expect((await owner.get<OwnerProjectSummary[]>('/projects/mine')).map(({ id }) => id)).toEqual([
      project.id,
    ]);
  });

  it('can ask for corrections, with a reason the family sees, and then accept them', async () => {
    const { client: owner, user } = await scenario.signUp();
    const { id } = await scenario.draft(owner);
    await scenario.submit(owner, id);

    const missing = await admin.failing('POST', `/admin/projects/${id}/moderate`, {
      action: 'REQUEST_CHANGES',
    });
    expect(missing.errors?.[0]?.path).toBe('reason');

    const reason = 'Dodajte fotografiju krova da bi majstori videli o čemu se radi.';
    await admin.post(`/admin/projects/${id}/moderate`, {
      action: 'REQUEST_CHANGES',
      reason,
      internalNote: 'Zvati ih u petak.',
    });
    const returned = await owner.get<OwnerProject>(`/projects/${id}/manage`);
    expect(returned.status).toBe('CHANGES_REQUESTED');
    expect(returned.moderation[0]).toMatchObject({ action: 'CHANGES_REQUESTED', reason });
    expect(JSON.stringify(returned)).not.toContain('Zvati ih u petak');
    const mail = (await app.mailFor(user.email)).at(-1);
    expect(mail?.text).toContain(reason);
    expect(mail?.text).not.toContain('Zvati ih u petak');

    await scenario.submit(owner, id);
    await scenario.approve(admin, id);
    await app.client().get(`/projects/${id}`);
  });

  it('can be refused for good', async () => {
    const { client: owner } = await scenario.signUp();
    const { id } = await scenario.draft(owner);
    await scenario.submit(owner, id);
    await admin.post(`/admin/projects/${id}/moderate`, {
      action: 'REJECT',
      reason: 'Platforma nije namenjena prodaji materijala.',
    });
    const rejected = await owner.get<OwnerProject>(`/projects/${id}/manage`);
    expect(rejected.status).toBe('REJECTED');
    expect(rejected.availableActions).toEqual(['ARCHIVE']);
  });

  it('happens once, even if two administrators click at the same moment', async () => {
    const { client: owner } = await scenario.signUp();
    const { id } = await scenario.draft(owner);
    await scenario.submit(owner, id);
    const { client: second } = await scenario.admin();
    const results = await Promise.all(
      [admin, second].map((client) =>
        client.request('POST', `/admin/projects/${id}/moderate`, { body: { action: 'APPROVE' } }),
      ),
    );
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
  });

  it('is repeated when the family changes a public project', async () => {
    const { owner, project } = await scenario.published(admin);
    await owner.put(
      `/projects/${project.id}`,
      await scenario.details({ title: 'Obnova krova, prozora i fasade' }),
    );
    // The change is visible at once and waits in the queue.
    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.title).toBe('Obnova krova, prozora i fasade');
    const queue = await admin.get<Paginated<{ id: string }>>(
      '/admin/projects?flag=changed&pageSize=50',
    );
    expect(queue.items.map(({ id }) => id)).toContain(project.id);

    const reviewed = await admin.post<AdminProject>(`/admin/projects/${project.id}/reviewed`);
    expect(reviewed.changedAfterReview).toBe(false);
  });
});

describe('a public project', () => {
  it('keeps its address when the title changes', async () => {
    const { owner, project } = await scenario.published(admin);
    const changed = await owner.put<OwnerProject>(
      `/projects/${project.id}`,
      await scenario.details({ title: 'Potpuno novi naslov projekta' }),
    );
    expect(changed.slug).toBe(project.slug);
  });

  it('cannot be emptied', async () => {
    const { owner, project } = await scenario.published(admin);
    const error = await owner.failing(
      'PUT',
      `/projects/${project.id}`,
      await scenario.details({ description: '' }),
    );
    expect(error.errors?.[0]?.path).toBe('description');
  });

  it('cannot be deleted, only hidden or archived', async () => {
    const { owner, project } = await scenario.published(admin);
    expect((await owner.failing('DELETE', `/projects/${project.id}`)).status).toBe(409);
  });

  it('shows work in progress and family news in its timeline', async () => {
    const { owner, project } = await scenario.published(admin);
    await owner.post(`/projects/${project.id}/transition`, { action: 'START' });
    await owner.post(`/projects/${project.id}/updates`, {
      title: 'Krenuli smo',
      body: 'Danas su stigli prvi majstori.',
    });
    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.status).toBe('IN_PROGRESS');
    expect(page.updates.map(({ type }) => type)).toEqual([
      'FAMILY_UPDATE',
      'WORK_STARTED',
      'PROJECT_PUBLISHED',
    ]);
  });
});

describe('the timeline as its owner sees it', () => {
  it('also shows hidden entries, and works while nobody else can open the project', async () => {
    const { owner, project } = await scenario.published(admin);
    const post = await owner.post<PublicProjectUpdate>(`/projects/${project.id}/updates`, {
      body: 'Danas su stigli prvi majstori.',
    });
    await admin.post(`/admin/updates/${post.id}/visibility`, {
      hidden: true,
      reason: 'U objavi je bio tuđi broj telefona.',
    });
    await owner.post(`/projects/${project.id}/transition`, { action: 'UNPUBLISH' });

    const own = await owner.get<Paginated<OwnerProjectUpdate>>(
      `/projects/${project.id}/manage/updates`,
    );
    expect(own.items.map(({ type, isHidden }) => [type, isHidden])).toEqual([
      ['FAMILY_UPDATE', true],
      ['PROJECT_PUBLISHED', false],
    ]);

    const { client: stranger } = await scenario.signUp();
    const path = `/projects/${project.id}/manage/updates`;
    expect((await stranger.failing('GET', path)).status).toBe(404);
    expect((await app.client().failing('GET', path)).status).toBe(401);
  });
});

describe('unpublishing', () => {
  it('removes the page, the photographs and the sitemap entry at once', async () => {
    const { owner, project } = await scenario.published(admin);
    const visitor = app.client();
    const image = `/media/${project.images[0]?.id}/medium`;
    expect((await visitor.request('GET', image)).status).toBe(200);

    const hidden = await owner.post<OwnerProject>(`/projects/${project.id}/transition`, {
      action: 'UNPUBLISH',
    });
    expect(hidden.status).toBe('UNPUBLISHED');
    // 410 and not 404, so that search engines drop the page quickly.
    expect((await visitor.failing('GET', `/projects/${project.slug}`)).status).toBe(410);
    expect((await visitor.failing('GET', image)).status).toBe(404);
    expect((await visitor.failing('POST', `/projects/${project.id}/contact/reveal`)).status).toBe(
      404,
    );
    expect(
      (
        await visitor.failing(
          'POST',
          `/requirements/${project.requirements[0]?.id}/offers`,
          scenario.offer(),
        )
      ).status,
    ).toBe(404);
    expect(await isListed(project.id)).toBe(false);
    const sitemap = await visitor.get<SitemapEntry[]>('/projects/sitemap');
    expect(sitemap.map(({ slug }) => slug)).not.toContain(project.slug);
  });

  it('is reversible by the family without another review', async () => {
    const { owner, project } = await scenario.published(admin);
    await owner.post(`/projects/${project.id}/transition`, { action: 'START' });
    await owner.post(`/projects/${project.id}/transition`, { action: 'UNPUBLISH' });
    const back = await owner.post<OwnerProject>(`/projects/${project.id}/transition`, {
      action: 'REPUBLISH',
    });
    expect(back.status).toBe('IN_PROGRESS');
    await app.client().get(`/projects/${project.slug}`);
  });

  it('by an administrator can only be lifted through another review', async () => {
    const { owner, project } = await scenario.published(admin);
    await admin.post(`/admin/projects/${project.id}/moderate`, {
      action: 'SUSPEND',
      reason: 'U opisu se traži uplata novca.',
    });
    expect((await app.client().failing('GET', `/projects/${project.slug}`)).status).toBe(410);
    const suspended = await owner.get<OwnerProject>(`/projects/${project.id}/manage`);
    expect(suspended.suspended).toBe(true);
    expect(suspended.availableActions).not.toContain('REPUBLISH');
    expect(
      (await owner.failing('POST', `/projects/${project.id}/transition`, { action: 'REPUBLISH' }))
        .status,
    ).toBe(409);

    await scenario.submit(owner, project.id);
    await scenario.approve(admin, project.id);
    await app.client().get(`/projects/${project.slug}`);
  });
});

describe('completion', () => {
  it('keeps the project among finished ones only with consent', async () => {
    const withConsent = await scenario.published(admin);
    const without = await scenario.published(admin);
    await withConsent.owner.post(`/projects/${withConsent.project.id}/transition`, {
      action: 'COMPLETE',
      showcaseConsent: true,
    });
    await without.owner.post(`/projects/${without.project.id}/transition`, {
      action: 'COMPLETE',
      showcaseConsent: false,
    });

    expect(await isListed(withConsent.project.id)).toBe(false);
    expect(await isListed(withConsent.project.id, '&status=completed')).toBe(true);
    expect(await isListed(without.project.id, '&status=completed')).toBe(false);
    expect((await app.client().failing('GET', `/projects/${without.project.slug}`)).status).toBe(
      410,
    );
  });

  it('stops showing the contact and accepting offers', async () => {
    const { owner, project, material } = await scenario.published(admin);
    const email = 'kombi-spreman@example.org';
    await app.client().post(`/requirements/${material.id}/offers`, scenario.offer({ email }));
    await owner.post(`/projects/${project.id}/transition`, {
      action: 'COMPLETE',
      showcaseConsent: true,
    });

    const visitor = app.client();
    const page = await visitor.get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.status).toBe('COMPLETED');
    expect(page.completedAt).not.toBeNull();
    expect(page.contact).toEqual({
      hasPublicPhone: false,
      displayName: null,
      preferredHours: null,
      preferredMethods: [],
    });
    expect((await visitor.failing('POST', `/projects/${project.id}/contact/reveal`)).status).toBe(
      404,
    );
    expect(
      (await visitor.failing('POST', `/requirements/${material.id}/offers`, scenario.offer()))
        .status,
    ).toBe(404);
    const [offer] = await scenario.offers(owner, project.id);
    expect(offer?.status).toBe('CANCELLED');
    expect((await app.mailFor(email)).at(-1)?.subject).toMatch(/više nije potrebna/);
  });

  it('leaves only what arrived, until the project is opened again', async () => {
    const { owner, project, material } = await scenario.published(admin);
    await owner.post(`/requirements/${material.id}/contributions`, scenario.delivery(4));
    const cement = await scenario.material(owner, project.id, {
      category: 'cement',
      title: 'Cement za malterisanje',
    });
    const read = () => app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    expect((await read()).requirements.map(({ id }) => id)).toContain(cement.id);

    await owner.post(`/projects/${project.id}/transition`, {
      action: 'COMPLETE',
      showcaseConsent: true,
    });
    const finished = await read();
    expect(finished.requirements.map(({ id }) => id)).toEqual([material.id]);
    expect(finished.outstandingCount).toBe(0);
    expect(finished.progress.materials).toEqual({ fulfilled: 0, partial: 1, total: 1 });

    // It is found by what it received, but not by what never came.
    const { items } = await app
      .client()
      .get<Paginated<ProjectCard>>('/projects?status=completed&category=pvc-stolarija&pageSize=50');
    expect(items.find(({ id }) => id === project.id)).toMatchObject({
      topNeeds: [],
      outstandingCategories: [],
      outstandingCount: 0,
    });
    expect(await isListed(project.id, '&status=completed&category=cement')).toBe(false);
    expect(await isListed(project.id, '&status=completed&q=malterisanje')).toBe(false);

    await owner.post(`/projects/${project.id}/transition`, { action: 'REOPEN' });
    expect((await read()).requirements.map(({ id }) => id)).toContain(cement.id);
    expect(await isListed(project.id, '&q=malterisanje')).toBe(true);
  });

  it('can be undone', async () => {
    const { owner, project } = await scenario.published(admin);
    await owner.post(`/projects/${project.id}/transition`, { action: 'COMPLETE' });
    const reopened = await owner.post<OwnerProject>(`/projects/${project.id}/transition`, {
      action: 'REOPEN',
    });
    expect(reopened).toMatchObject({ status: 'IN_PROGRESS', completedAt: null });
  });

  it('archives for good, without the phone number', async () => {
    const { owner, project } = await scenario.published(admin);
    await owner.post(`/projects/${project.id}/transition`, { action: 'COMPLETE' });
    const archived = await owner.post<OwnerProject>(`/projects/${project.id}/transition`, {
      action: 'ARCHIVE',
    });
    expect(archived.contact).toMatchObject({ phone: null, isPublic: false });
    expect(archived.availableActions).toEqual([]);
  });
});

describe('statistics', () => {
  it('count what is in the database and nothing else', async () => {
    const fresh = await startApp();
    try {
      const own = new Scenario(fresh);
      const { client: moderator } = await own.admin();
      expect(await fresh.client().get<PublicStatistics>('/statistics')).toEqual({
        publishedProjects: 0,
        activeMaterialRequirements: 0,
        activeServiceRequirements: 0,
        confirmedMaterialDonations: 0,
        completedProjects: 0,
      });

      const first = await own.published(moderator);
      await own.published(moderator);
      const { client: third } = await own.signUp();
      await own.draft(third);
      await fresh.client().post(`/requirements/${first.material.id}/offers`, own.offer());
      await first.owner.post(`/requirements/${first.material.id}/contributions`, own.delivery(4));
      await first.owner.post(`/requirements/${first.service.id}/contributions`, own.work(true));

      // The administrators' figures aren't cached.
      expect(await moderator.get('/admin/statistics')).toMatchObject({
        publishedProjects: 2,
        activeMaterialRequirements: 2,
        activeServiceRequirements: 1,
        confirmedMaterialDonations: 1,
        completedProjects: 0,
        offersLast30Days: 1,
        contributionsLast30Days: 2,
        projectsByStatus: { DRAFT: 1, PUBLISHED: 2 },
      });
    } finally {
      await fresh.close();
    }
  });
});
