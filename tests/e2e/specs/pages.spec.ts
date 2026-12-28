import type { Page } from '@playwright/test';
import { inspect } from '../support/inspection.js';
import { ADMIN, COMPANY, DONOR, FAMILY, type Person, PROVIDER } from '../support/people.js';
import { picture } from '../support/pictures.js';
import { beSignedIn, read } from '../support/session.js';
import { publishedProject, Someone, startProject } from '../support/someone.js';
import { expect, test } from '../support/test.js';

/** Every page of the site: it opens, it can be read and used by everybody, and it's quiet. */

interface Row {
  id: string;
  slug: string;
}
const firstOf = async (page: Page, path: string): Promise<Row> => {
  const list = await read<Row[] | { items: Row[] }>(page, path);
  const row = (Array.isArray(list) ? list : list.items)[0];
  if (!row) throw new Error(`${path} is empty. Does the site have the demo data?`);
  return row;
};

const PUBLIC: Record<string, string | ((page: Page) => Promise<string>)> = {
  pocetna: '/',
  projekti: '/projekti',
  'projekti-filteri': '/projekti?type=material&priority=urgent,high&sort=urgent',
  'projekti-prazno': '/projekti?q=nepostojeci',
  projekat: async (page) => `/projekti/${(await firstOf(page, '/projects')).slug}`,
  'zavrsen-projekat': async (page) =>
    `/projekti/${(await firstOf(page, '/projects?status=completed')).slug}`,
  materijal: '/materijal',
  usluge: '/usluge',
  'ko-nudi-pomoc': '/ko-nudi-pomoc',
  'prijava-opstini': '/prijava-opstini',
  'spisak-za-firme': '/spisak-za-firme',
  'kako-pomoci': '/kako-pomoci',
  'o-inicijativi': '/o-inicijativi',
  bezbednost: '/bezbednost',
  transparentnost: '/transparentnost',
  privatnost: '/politika-privatnosti',
  uslovi: '/uslovi-koriscenja',
  organizacije: '/organizacije',
  organizacija: async (page) => `/organizacije/${(await firstOf(page, '/organizations')).slug}`,
  zloupotreba: '/prijava-zloupotrebe',
  prijava: '/prijava',
  registracija: '/registracija',
  'zaboravljena-lozinka': '/zaboravljena-lozinka',
  'prijavi-stetu': '/prijavi-stetu',
  // Opened without the secret part of the address, as after a badly copied link.
  'potvrda-adrese': '/potvrda-adrese',
  'nova-lozinka': '/nova-lozinka',
  'otkazi-ponudu': '/otkazi-ponudu',
};

/** The project with offers, deliveries and news: there is the most to see on its pages. */
const ofProject = (part: string) => async (page: Page) => {
  const projects = await read<(Row & { status: string })[]>(page, '/projects/mine');
  const project = projects.find(({ status }) => status === 'IN_PROGRESS');
  if (!project) throw new Error('The demo family has no project in progress.');
  return `/nalog/projekti/${project.id}${part}`;
};

const PRIVATE: { person: Person; pages: typeof PUBLIC }[] = [
  {
    person: FAMILY,
    pages: {
      'moji-projekti': '/nalog',
      'moj-projekat': ofProject(''),
      'moj-materijal': ofProject('/materijal'),
      'moje-usluge': ofProject('/usluge'),
      'moje-ponude': ofProject('/ponude'),
      'sta-je-stiglo': ofProject('/stiglo'),
      'moje-primljeno': ofProject('/primljeno'),
      'moje-fotografije': ofProject('/fotografije'),
      'moj-napredak': ofProject('/napredak'),
      'moji-podaci': ofProject('/podaci'),
      'moj-kontakt': ofProject('/kontakt'),
      podesavanja: '/nalog/podesavanja',
    },
  },
  {
    person: DONOR,
    pages: {
      'poslate-ponude': '/nalog/ponude',
      'nalog-donatora': '/nalog',
    },
  },
  { person: PROVIDER, pages: { 'nudim-pomoc': '/nalog/nudim-pomoc' } },
  { person: COMPANY, pages: { 'moja-organizacija': '/nalog/organizacija' } },
  {
    person: ADMIN,
    pages: {
      admin: '/admin',
      'admin-projekti': '/admin/projekti',
      'admin-projekat': async (page) =>
        `/admin/projekti/${(await firstOf(page, '/admin/projects?flag=reported')).id}`,
      'admin-hitno': async (page) =>
        `/admin/projekti/${(await firstOf(page, '/admin/projects?flag=urgency')).id}`,
      'admin-ponude': '/admin/ponude',
      'admin-prijave': '/admin/prijave',
      'admin-ponudjaci': '/admin/ponudjaci',
      'admin-organizacije': '/admin/organizacije',
      'admin-korisnici': '/admin/korisnici',
      'admin-kategorije': '/admin/kategorije',
      'admin-provere': '/admin/provere',
      'admin-statistika': '/admin/statistika',
      'admin-dnevnik': '/admin/dnevnik',
    },
  },
];

async function check(page: Page, name: string, address: string): Promise<void> {
  const refused: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400) refused.push(`${response.status()}: ${response.url()}`);
  });
  await page.goto(address);
  await expect(page.locator('html[data-ready]')).toBeAttached();
  await expect(page.getByText('Učitavanje…')).toHaveCount(0);
  await picture(page, name);
  await inspect(page);
  expect(refused).toEqual([]);
}

for (const [name, address] of Object.entries(PUBLIC)) {
  test(`visitor: ${name}`, async ({ page }) => {
    await check(page, name, typeof address === 'string' ? address : await address(page));
  });
}

for (const { person, pages } of PRIVATE) {
  for (const [name, address] of Object.entries(pages)) {
    test(`${person.name}: ${name}`, async ({ page }) => {
      await beSignedIn(page, person);
      await check(page, name, typeof address === 'string' ? address : await address(page));
    });
  }
}

test('somebody reporting damage: all six steps', async ({ browser }) => {
  const family = await Someone.registered(browser, 'Ljubica Primer');
  const { id } = await startProject(family);
  for (const step of ['kontakt', 'steta', 'fotografije', 'materijal', 'usluge', 'pregled']) {
    await test.step(step, () =>
      check(family.page, `korak-${step}`, `/prijavi-stetu/${id}/${step}`),
    );
  }
});

test('what cannot be shown says so, and leads further', async ({ browser, page }) => {
  const { family, project } = await publishedProject(browser);
  await family.api('POST', `/projects/${project.id}/transition`, { action: 'UNPUBLISH' });
  const donor = await Someone.signedIn(browser, DONOR);

  for (const [visitor, address, status, title] of [
    [page, '/nepostojeca-stranica', 404, 'Ova stranica ne postoji'],
    [page, '/projekti/nepostojeci', 404, 'Ova stranica ne postoji'],
    [page, '/organizacije/nepostojeca', 404, 'Ova stranica ne postoji'],
    [page, `/projekti/${project.slug}`, 410, 'Ovaj projekat više nije javan'],
    // Private pages are drawn in the browser, so the server doesn't know yet what they will show.
    [donor.page, '/admin', 200, 'Nemate pristup ovoj stranici'],
    [donor.page, `/nalog/projekti/${project.id}`, 200, 'Ova stranica ne postoji'],
  ] as const) {
    await test.step(`${status} ${address}`, async () => {
      expect((await visitor.goto(address))?.status()).toBe(status);
      await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
      await picture(visitor, `greska-${status}`);
      await inspect(visitor);
      await visitor.getByRole('main').getByRole('link', { name: 'Projekti obnove' }).click();
      await expect(visitor).toHaveURL('/projekti');
      await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Projekti obnove');
    });
  }
});
