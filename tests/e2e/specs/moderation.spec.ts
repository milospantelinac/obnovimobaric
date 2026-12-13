import { messageFor } from '../support/mailbox.js';
import { ADMIN } from '../support/people.js';
import { picture } from '../support/pictures.js';
import { publishedProject, Someone, submitProject } from '../support/someone.js';
import { expect, test } from '../support/test.js';

test('a project is returned with an explanation, corrected and published', async ({ browser }) => {
  const family = await Someone.registered(browser, 'Nada Primer');
  const admin = await Someone.signedIn(browser, ADMIN);
  const { id } = await submitProject(family);

  await admin.page.goto(`/admin/projekti/${id}`);
  await admin.page.getByRole('button', { name: 'Zatraži izmene' }).click();
  const dialog = admin.page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Pošalji porodici' }).click();
  await expect(dialog.getByRole('textbox').first()).toHaveAttribute('aria-invalid', 'true');
  await dialog
    .getByLabel('Poruka za porodicu')
    .fill('Molimo Vas, napišite koliko prozora nedostaje.');
  await dialog.getByLabel('Interna beleška').fill('Zvati ako se ne jave do petka.');
  await picture(admin.page, 'zatrazi-izmene');
  await dialog.getByRole('button', { name: 'Pošalji porodici' }).click();
  await expect(admin.page.getByText('Projekat je vraćen porodici na ispravku.')).toBeVisible();

  const message = await messageFor(family.person.email, /potrebna je mala izmena/i);
  expect(message).toContain('napišite koliko prozora nedostaje');
  expect(message).not.toContain('Zvati ako');

  await family.page.goto(`/nalog/projekti/${id}`);
  await expect(family.page.getByText('napišite koliko prozora nedostaje').first()).toBeVisible();
  await expect(family.page.getByText('Zvati ako')).toHaveCount(0);
  await picture(family.page, 'vracen-projekat');
  await family.page.getByRole('link', { name: 'Ispravi i pošalji ponovo' }).click();
  await expect(family.page).toHaveURL(`/prijavi-stetu/${id}/pregled`);
  await family.page.getByRole('checkbox').first().check();
  await family.page.getByRole('button', { name: 'Pošalji prijavu na pregled' }).click();
  await expect(family.page.getByText('Prijava je poslata.')).toBeVisible();

  await admin.page.reload();
  await expect(admin.page.getByText('Zvati ako se ne jave do petka.')).toBeVisible();
  await admin.page.getByRole('button', { name: 'Odobri i objavi' }).click();
  await dialog.getByRole('button', { name: 'Objavi' }).click();
  await expect(admin.page.getByRole('link', { name: 'Javna stranica projekta' })).toBeVisible();
});

test('a visitor reports private information, and an administrator removes it', async ({
  browser,
  page: visitor,
}) => {
  const { family, admin, project } = await publishedProject(browser);
  const address = `/projekti/${project.slug}`;
  await visitor.goto(address);
  await visitor.getByRole('link', { name: 'Prijavite problem sa ovim projektom' }).click();
  await visitor.getByRole('radio', { name: /lični podaci/ }).check();
  await visitor
    .getByLabel('Opišite šta ste primetili')
    .fill('Na prvoj fotografiji se vidi kućni broj.');
  await visitor.getByRole('button', { name: 'Pošalji prijavu' }).click();
  await expect(visitor.getByText('Prijava je primljena')).toBeVisible();

  await admin.page.goto('/admin');
  await admin.page.getByRole('link', { name: /^Prijave zloupotrebe/ }).click();
  await admin.page
    .getByRole('listitem')
    .filter({ has: admin.page.locator(`a[href="/admin/projekti/${project.id}"]`) })
    .getByRole('link', { name: /^Projekat:/ })
    .click();
  await expect(admin.page.getByText('Na prvoj fotografiji se vidi kućni broj.')).toBeVisible();
  await picture(admin.page, 'prijavljen-projekat');

  const dialog = admin.page.getByRole('dialog');
  await admin.page.getByRole('button', { name: /^Sakrij.*fotografiju 1/ }).click();
  await dialog.getByLabel('Razlog').fill('Na fotografiji se vidi kućni broj.');
  await dialog.getByRole('button', { name: 'Sakrij', exact: true }).click();
  await expect(admin.page.getByText(/^Fotografija više nije javna/)).toBeVisible();
  await admin.page.getByRole('button', { name: 'Rešeno' }).click();
  await dialog.getByLabel('Šta je preduzeto?').fill('Fotografija je sakrivena.');
  await dialog.getByRole('button', { name: 'Sačuvaj' }).click();
  await expect(admin.page.getByText('Prijava je završena.')).toBeVisible();

  const image = `/api/v1/media/${project.images[0]?.id}`;
  for (const variant of ['small', 'large', 'share']) {
    expect((await visitor.request.get(`${image}/${variant}`)).status()).toBe(404);
  }
  expect(await (await visitor.request.get(address)).text()).not.toContain(image);
  expect(await messageFor(family.person.email, /izmena na vašem projektu/i)).toContain(
    'kućni broj',
  );

  await admin.page.goto('/admin/dnevnik');
  await expect(
    admin.page.getByRole('listitem').filter({ hasText: 'Fotografija je sakrivena' }).first(),
  ).toBeVisible();
});

test('the label "urgent" appears only after an administrator confirms it', async ({
  browser,
  page: visitor,
}) => {
  const { admin, project } = await publishedProject(browser, { urgent: true });
  const address = `/projekti/${project.slug}`;
  const urgent = visitor.locator('li[id^="potreba-"]').getByText('Hitno', { exact: true });
  await visitor.goto(address);
  await expect(visitor.locator('li[id^="potreba-"]').getByText('Važno')).toBeVisible();
  await expect(urgent).toHaveCount(0);

  await admin.page.goto(`/admin/projekti/${project.id}`);
  await expect(admin.page.getByText('Porodica traži oznaku „hitno”')).toBeVisible();
  await admin.page.getByRole('button', { name: /^Potvrdi/ }).click();
  await expect(admin.page.getByText(/^Oznaka „hitno” je potvrđena: /)).toBeVisible();

  await visitor.reload();
  await expect(urgent).toBeVisible();
});

test('a suspended account disappears from the site, and can come back', async ({
  browser,
  page: visitor,
}) => {
  const { family, admin, project } = await publishedProject(browser);
  const address = `/projekti/${project.slug}`;
  await admin.page.goto(`/admin/korisnici?q=${encodeURIComponent(family.person.email)}`);
  await admin.page.getByRole('button', { name: /^Suspenduj/ }).click();
  const dialog = admin.page.getByRole('dialog');
  await dialog.getByLabel('Razlog').fill('Traži uplatu na račun.');
  await picture(admin.page, 'suspenzija');
  await dialog.getByRole('button', { name: 'Suspenduj nalog' }).click();
  await expect(admin.page.getByText(/^Nalog je suspendovan/)).toBeVisible();
  expect((await visitor.request.get(address)).status()).toBe(410);

  await visitor.goto('/prijava');
  await visitor.getByLabel('E-pošta').fill(family.person.email);
  await visitor.getByLabel('Lozinka', { exact: true }).fill(family.person.password);
  await visitor.getByRole('button', { name: 'Prijavi se' }).click();
  await expect(visitor.getByRole('alert').first()).toContainText('Razlog: Traži uplatu na račun.');

  await admin.page.getByRole('button', { name: /^Ponovo aktiviraj/ }).click();
  await expect(admin.page.getByText(/^Nalog je ponovo aktivan/)).toBeVisible();
  expect((await visitor.request.get(address)).status()).toBe(200);
});

test('a company gets a public profile only after it has been reviewed', async ({
  browser,
  page: visitor,
}) => {
  const company = await Someone.registered(browser, 'Ivan Primer', 'ORGANIZATION');
  const admin = await Someone.signedIn(browser, ADMIN);
  const name = `Krovovi Primer ${Date.now()}`;
  const { page } = company;
  await page.goto('/nalog/organizacija');
  await page.getByRole('textbox', { name: 'Naziv' }).fill(name);
  await page.getByLabel('Čime se bavite?').fill('Izrada i popravka krovova');
  await page.getByRole('checkbox', { name: 'Majstorske usluge' }).check();
  await page.getByRole('checkbox', { name: /naziv naše organizacije/ }).check();
  await page.getByRole('button', { name: 'Napravi profil' }).click();
  await expect(page.getByText(/čeka pregled/).first()).toBeVisible();
  await picture(page, 'nova-organizacija');

  await visitor.goto('/organizacije');
  await expect(visitor.getByText(name)).toHaveCount(0);

  await admin.page.goto('/admin/organizacije?status=pending_review');
  const row = admin.page.getByRole('listitem').filter({ hasText: name });
  await row.getByRole('button', { name: /^Objavi/ }).click();
  await expect(admin.page.getByText(`Profil je javan: ${name}.`)).toBeVisible();

  await visitor.reload();
  await visitor.getByRole('link', { name }).click();
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(name);
  expect(await visitor.content()).not.toContain(company.person.email);
});
