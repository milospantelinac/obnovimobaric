import { messageFor } from '../support/mailbox.js';
import { ADMIN } from '../support/people.js';
import { picture } from '../support/pictures.js';
import { publishedProject, Someone, startProject, submitProject } from '../support/someone.js';
import { expect, test } from '../support/test.js';

test('a rejected project stays private, and the family learns why', async ({ browser }) => {
  const family = await Someone.registered(browser, 'Nada Primer');
  const admin = await Someone.signedIn(browser, ADMIN);
  const { id } = await submitProject(family);

  await admin.page.goto(`/admin/projekti/${id}`);
  await admin.page.getByRole('button', { name: 'Odbij', exact: true }).click();
  const dialog = admin.page.getByRole('dialog');
  await dialog.getByLabel('Razlog').fill('Na fotografijama nije kuća iz opisa.');
  await dialog.getByRole('button', { name: 'Odbij projekat' }).click();
  await expect(admin.page.getByText('Projekat je odbijen. Porodica je obaveštena.')).toBeVisible();

  expect(await messageFor(family.person.email, /projekat nije prihvaćen/i)).toContain(
    'nije kuća iz opisa',
  );
  await family.page.goto(`/nalog/projekti/${id}`);
  await expect(family.page.getByText('nije kuća iz opisa').first()).toBeVisible();
  await expect(family.page.getByRole('link', { name: /pošalji ponovo/i })).toHaveCount(0);
  await picture(family.page, 'odbijen-projekat');
});

test('a name is taken out of a title, and out of the address with it', async ({
  browser,
  page: visitor,
}) => {
  const { family, admin, project } = await publishedProject(browser, {
    title: 'Obnova kuće porodice Zorić',
  });
  expect(project.slug).toContain('zoric');

  await admin.page.goto(`/admin/projekti/${project.id}`);
  await admin.page.getByRole('button', { name: 'Ukloni privatne podatke iz teksta' }).click();
  const dialog = admin.page.getByRole('dialog');
  await dialog.getByLabel('Naslov').fill('Obnova porodične kuće');
  await expect(dialog.getByText(/Stari linkovi više neće raditi/)).toBeVisible();
  await dialog.getByLabel('Šta ste uklonili i zašto?').fill('U naslovu je bilo prezime.');
  await picture(admin.page, 'privatni-podaci');
  await dialog.getByRole('button', { name: 'Sačuvaj' }).click();
  await expect(admin.page.getByRole('heading', { level: 1 })).toHaveText('Obnova porodične kuće');

  expect((await visitor.request.get(`/projekti/${project.slug}`)).status()).toBe(404);
  const address = await admin.page
    .getByRole('link', { name: 'Javna stranica projekta' })
    .getAttribute('href');
  await visitor.goto(address ?? '');
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Obnova porodične kuće');
  expect(await visitor.content()).not.toMatch(/zorić|zoric/i);

  const message = await messageFor(family.person.email, /izmena na vašem projektu/i);
  expect(message).toContain('U naslovu je bilo prezime.');
  expect(message).toContain('linkovi koje ste ranije delili više ne rade');
  expect(message).not.toMatch(/zorić|zoric/i);

  // The log names the project as it's called now, and doesn't keep the old title.
  await admin.page.goto(`/admin/dnevnik?entityId=${project.id}`);
  await expect(
    admin.page.getByRole('link', { name: 'Obnova porodične kuće' }).first(),
  ).toBeVisible();
  expect(await admin.page.content()).not.toMatch(/zorić|zoric/i);
});

test('a post can be hidden and shown again', async ({ browser, page: visitor }) => {
  const { family, admin, project } = await publishedProject(browser);
  await family.api('POST', `/projects/${project.id}/updates`, {
    title: 'Radovi počinju',
    body: 'Majstori dolaze u ponedeljak.',
  });
  const post = visitor.getByText('Majstori dolaze u ponedeljak.');
  await visitor.goto(`/projekti/${project.slug}`);
  await expect(post).toBeVisible();

  await admin.page.goto(`/admin/projekti/${project.id}`);
  await admin.page.getByRole('button', { name: /^Sakrij.*Radovi počinju/ }).click();
  const dialog = admin.page.getByRole('dialog');
  await dialog.getByLabel('Razlog').fill('Iz objave se vidi kada u kući nema nikoga.');
  await dialog.getByRole('button', { name: 'Sakrij', exact: true }).click();
  await expect(admin.page.getByText(/^Objava više nije javna/)).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(post).toHaveCount(0);

  await admin.page.getByRole('button', { name: /^Ponovo prikaži.*Radovi počinju/ }).click();
  await expect(admin.page.getByText('Objava je ponovo vidljiva.')).toBeVisible();
  await visitor.reload();
  await expect(post).toBeVisible();
});

test('the site says who checked the damage, and only if somebody did', async ({
  browser,
  page: visitor,
}) => {
  const { admin, project } = await publishedProject(browser);
  const check = visitor
    .locator('div')
    .filter({ has: visitor.getByText('Nezavisna provera štete') });
  await visitor.goto(`/projekti/${project.slug}`);
  await expect(check.last()).toContainText('Nije obavljena ili nam nije dostavljena.');

  await admin.page.goto(`/admin/projekti/${project.id}`);
  await admin.page.getByRole('button', { name: 'Zabeleži nezavisnu proveru' }).click();
  const dialog = admin.page.getByRole('dialog');
  const source = 'Zapisnik opštinske komisije od 3. 12. 2026.';
  await dialog.getByLabel('Ko je i kada proverio štetu?').fill(source);
  await dialog.getByLabel('Interna beleška').fill('Kopiju je pokazao vlasnik.');
  await dialog.getByRole('button', { name: 'Zabeleži' }).click();
  await expect(admin.page.getByText(/^Provera je zabeležena/)).toBeVisible();
  await visitor.reload();
  await expect(check.last()).toContainText(source);
  expect(await visitor.content()).not.toContain('Kopiju je pokazao');

  await admin.page.goto('/admin/provere');
  await expect(admin.page.getByRole('listitem').filter({ hasText: source }).first()).toBeVisible();
  await admin.page.goto(`/admin/projekti/${project.id}`);
  await admin.page.getByRole('button', { name: 'Ukloni ovu belešku' }).click();
  await dialog.getByLabel('Razlog').fill('Zapisnik se odnosi na drugu kuću.');
  await dialog.getByRole('button', { name: 'Ukloni', exact: true }).click();
  await expect(admin.page.getByText('Beleška o proveri je uklonjena.')).toBeVisible();
  await visitor.reload();
  await expect(check.last()).toContainText('Nije obavljena ili nam nije dostavljena.');
});

test('families choose from the categories that administrators keep', async ({ browser }) => {
  const admin = await Someone.signedIn(browser, ADMIN);
  const family = await Someone.registered(browser, 'Ljubica Primer');
  const { id } = await startProject(family);
  const name = `Oluci ${Date.now()}`;

  const dialog = admin.page.getByRole('dialog');
  await admin.page.goto('/admin/kategorije');
  await admin.page.getByRole('button', { name: 'Dodaj materijal' }).click();
  await dialog.getByLabel('Naziv').fill(name);
  await dialog.getByLabel('Uobičajena jedinica mere').selectOption({ label: 'Metar (m)' });
  await dialog.getByLabel('Upozorenje o bezbednosti').fill('Ne radite na merdevinama po vetru.');
  await picture(admin.page, 'nova-kategorija');
  await dialog.getByRole('button', { name: 'Sačuvaj' }).click();
  await expect(admin.page.getByText('Kategorija je sačuvana.')).toBeVisible();

  const choice = family.page.getByLabel('Koji materijal Vam je potreban?');
  const option = choice.locator('option', { hasText: name });
  await family.page.goto(`/prijavi-stetu/${id}/materijal`);
  await family.page.getByRole('button', { name: 'Dodaj materijal' }).click();
  await choice.selectOption({ label: name });
  await expect(family.page.getByLabel('Jedinica mere')).toHaveValue('METER');

  await admin.page.getByRole('button', { name: new RegExp(`^Izmeni.*${name}`) }).click();
  await dialog.getByRole('checkbox', { name: 'Može da se izabere za nove potrebe' }).uncheck();
  await dialog.getByRole('button', { name: 'Sačuvaj' }).click();
  await expect(
    admin.page.getByRole('listitem').filter({ hasText: name }).getByText('(isključena)'),
  ).toBeVisible();
  await family.page.reload();
  await family.page.getByRole('button', { name: 'Dodaj materijal' }).click();
  await expect(choice.locator('option', { hasText: 'Crep' })).toHaveCount(1);
  await expect(option).toHaveCount(0);
});
