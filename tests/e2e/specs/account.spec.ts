import { readFile } from 'node:fs/promises';
import type { PersonalDataExport } from '@obnovimo/shared';
import { linkFor } from '../support/mailbox.js';
import { ADMIN, DONOR, signIn } from '../support/people.js';
import { picture } from '../support/pictures.js';
import { publishedProject, Someone, startProject } from '../support/someone.js';
import { expect, test } from '../support/test.js';

test('somebody who forgot the password chooses a new one', async ({ browser, page }) => {
  const { person, page: phone } = await Someone.registered(browser, 'Petar Zaboravni', 'DONOR');

  await page.goto('/prijava');
  await page.getByRole('link', { name: /Zaboravili ste lozinku/ }).click();
  await page.getByLabel('E-pošta sa kojom ste otvorili nalog').fill(person.email);
  await page.getByRole('button', { name: 'Pošalji link za novu lozinku' }).click();
  await expect(page.getByText('Proverite e-poštu')).toBeVisible();

  const link = await linkFor(person.email, /nova lozinka/i, /^\/nova-lozinka$/);
  await page.goto(link);
  await page.getByLabel('Nova lozinka').fill('kratka');
  await page.getByRole('button', { name: 'Sačuvaj novu lozinku' }).click();
  await expect(page.getByLabel('Nova lozinka')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Nova lozinka').fill('zelena klupa pored reke');
  await page.getByRole('button', { name: 'Sačuvaj novu lozinku' }).click();
  await expect(page.getByText('Lozinka je promenjena')).toBeVisible();

  // The other device is signed out, and the link can't be used again.
  await phone.goto('/nalog');
  await expect(phone).toHaveURL(/\/prijava/);
  await signIn(page, { ...person, password: 'zelena klupa pored reke' }, /\/nalog$/);
  await page.goto(link);
  // A phone loads the page again after a visit to another app. The secret part is no longer in the address.
  await expect(page.getByLabel('Nova lozinka')).toBeVisible();
  await expect(page).toHaveURL(/\/nova-lozinka$/);
  await page.reload();
  await page.getByLabel('Nova lozinka').fill('jos jedna nova lozinka');
  await page.getByRole('button', { name: 'Sačuvaj novu lozinku' }).click();
  await expect(page.getByRole('alert').first()).toContainText(/link/i);
});

test('a wrong password is refused without saying which part is wrong', async ({ page }) => {
  for (const email of [DONOR.email, 'nepoznat@example.com']) {
    await page.goto('/prijava');
    await page.getByLabel('E-pošta').fill(email);
    await page.getByLabel('Lozinka', { exact: true }).fill('sigurno nije ovo');
    await page.getByRole('button', { name: 'Prijavi se' }).click();
    await expect(page.getByRole('alert').first()).toContainText(
      'Adresa e-pošte ili lozinka nisu ispravne',
    );
  }
  await picture(page, 'pogresna-lozinka');
});

test('private pages ask for a sign-in and then open', async ({ page }) => {
  await page.goto('/nalog/podesavanja');
  await expect(page).toHaveURL('/prijava?nastavi=/nalog/podesavanja');
  await page.getByLabel('E-pošta').fill(DONOR.email);
  await page.getByLabel('Lozinka', { exact: true }).fill(DONOR.password);
  await page.getByRole('button', { name: 'Prijavi se' }).click();
  await expect(page).toHaveURL('/nalog/podesavanja');

  await page.getByRole('button', { name: 'Odjavi se' }).click();
  await expect(page).toHaveURL('/');
  expect((await page.request.get('/api/v1/auth/me')).status()).toBe(401);
  await page.goto('/nalog');
  await expect(page).toHaveURL(/\/prijava/);
});

test('nobody reaches what belongs to somebody else', async ({ browser }) => {
  const { family, project } = await publishedProject(browser);
  const donor = await Someone.signedIn(browser, DONOR);

  await donor.page.goto('/admin');
  await expect(donor.page.getByRole('heading', { level: 1 })).toHaveText(
    'Nemate pristup ovoj stranici',
  );
  await donor.page.goto(`/nalog/projekti/${project.id}`);
  await expect(donor.page.getByRole('heading', { level: 1 })).toHaveText('Ova stranica ne postoji');

  for (const path of [
    `/projects/${project.id}/manage`,
    `/projects/${project.id}/offers`,
    `/admin/projects/${project.id}`,
    '/admin/users',
  ]) {
    expect([403, 404], path).toContain((await donor.send('GET', path)).status());
  }
  expect((await family.send('GET', '/admin/users')).status()).toBe(403);
  const theft = await donor.send('POST', `/projects/${project.id}/transition`, {
    action: 'UNPUBLISH',
  });
  expect(theft.status()).toBe(404);
});

test('a request from another site is refused', async ({ browser }) => {
  const donor = await Someone.signedIn(browser, DONOR);
  const attempt = await donor.page.request.post('/api/v1/auth/logout', {
    headers: { origin: 'https://example.org' },
  });
  expect(attempt.status()).toBe(403);
  expect((await donor.send('GET', '/auth/me')).status()).toBe(200);
});

test('the session cookies are out of reach for scripts', async ({ browser }) => {
  const admin = await Someone.signedIn(browser, ADMIN);
  const cookies = await admin.page.context().cookies();
  const names = cookies.map(({ name }) => name.replace('__Secure-', '')).sort();
  expect(names).toEqual(['ob_access', 'ob_csrf', 'ob_refresh']);
  for (const { name, httpOnly, sameSite } of cookies) {
    expect(sameSite, name).not.toBe('None');
    expect(httpOnly, name).toBe(!name.endsWith('ob_csrf'));
  }
});

test('what is typed and pressed before the scripts arrive is not lost', async ({ page }) => {
  // A slow connection: the page is there, its scripts arrive only when this test lets them.
  let release!: () => void;
  const arrived = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    (url) => url.pathname.startsWith('/_nuxt/') && !url.pathname.endsWith('.css'),
    async (route) => {
      await arrived;
      await route.continue();
    },
  );
  await page.goto('/prijava', { waitUntil: 'commit' });
  await page.getByLabel('E-pošta').fill(DONOR.email);
  await page.getByLabel('Lozinka', { exact: true }).fill(DONOR.password);
  await page.getByRole('button', { name: 'Prijavi se' }).click();
  expect(await page.locator('html[data-ready]').count()).toBe(0);
  release();
  await expect(page).toHaveURL(/\/nalog$/, { timeout: 30_000 });
});

test('a copy of all data can be taken home', async ({ browser }) => {
  const { family, project } = await publishedProject(browser);
  await family.page.goto('/nalog/podesavanja');
  const [download] = await Promise.all([
    family.page.waitForEvent('download'),
    family.page.getByRole('button', { name: 'Preuzmi podatke' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^moji-podaci-\d{4}-\d{2}-\d{2}\.json$/);
  const data = JSON.parse(await readFile(await download.path(), 'utf8')) as PersonalDataExport;
  expect(data.account.email).toBe(family.person.email);
  expect(data.projects.map(({ title }) => title)).toEqual([project.title]);
  await expect(family.page.getByText('Kopija Vaših podataka je preuzeta.')).toBeVisible();

  // The settings say which project a consent was given for.
  await expect(
    family.page.getByRole('listitem').filter({ hasText: 'Javno prikazivanje broja telefona' }),
  ).toContainText(project.title);
});

test('a report that was started can be continued another day', async ({ browser, page }) => {
  const family = await Someone.registered(browser, 'Ljubica Primer');
  const { id } = await startProject(family);
  await family.page.goto(`/prijavi-stetu/${id}/steta`);
  await family.page.getByLabel('Naslov projekta').fill('Popravka krova na pomoćnoj zgradi');
  await family.page.getByRole('button', { name: 'Sačuvaj i završi kasnije' }).click();
  await expect(family.page).toHaveURL(/\/nalog$/);

  // On another device.
  await signIn(page, family.person, /\/nalog$/);
  await expect(page.getByText('Popravka krova na pomoćnoj zgradi')).toBeVisible();
  await page.getByRole('link', { name: 'Nastavi prijavu' }).click();
  await expect(page).toHaveURL(`/prijavi-stetu/${id}/steta`);
  await expect(page.getByLabel('Naslov projekta')).toHaveValue('Popravka krova na pomoćnoj zgradi');
});

test('from the sign-in page to a new account, after saying why', async ({ page }) => {
  await page.goto('/prijava');
  await page.getByRole('link', { name: 'Napravi nalog' }).click();
  await expect(page).toHaveURL(/\/registracija$/);
  for (const reason of await page.getByRole('radio').all()) await expect(reason).not.toBeChecked();
  await page.getByRole('button', { name: 'Otvori nalog' }).click();
  await expect(page.getByText('Izaberite jednu od ponuđenih mogućnosti.').first()).toBeVisible();
});
