import { fileURLToPath } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { linkFor, messageFor } from '../support/mailbox.js';
import { ADMIN, newPerson, signIn } from '../support/people.js';
import { picture } from '../support/pictures.js';
import { expect, test } from '../support/test.js';

const photo = (name: string): string =>
  fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

/** The way of one family through the whole site, with the people who help it. */
test('a family reports damage, receives help and finishes the rebuilding', async ({
  page,
  browser,
}) => {
  test.setTimeout(240_000);
  const family = newPerson('Milica Probna');
  const donor = newPerson('Stolarija Primer');
  let dashboard = '';
  let publicPage = '';

  await test.step('opens an account', async () => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Prijavi štetu' }).first().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Prijavi štetu');
    await page.getByLabel('Ime i prezime').fill(family.name);
    await page.getByLabel('E-pošta').fill(family.email);
    await page.getByLabel('Lozinka', { exact: true }).fill(family.password);
    await page.getByRole('checkbox', { name: /uslov/i }).check();
    await page.getByRole('checkbox', { name: /privatnost/i }).check();
    await picture(page, 'nalog');
    await page.getByRole('button', { name: 'Otvori nalog i nastavi' }).click();
    await expect(page).toHaveURL(/\/potvrdite-email/);
    await picture(page, 'potvrdite-adresu');
    const done = page.getByRole('button', { name: 'Potvrdio/la sam adresu' });
    await done.click();
    await expect(page.getByText('Adresa još nije potvrđena')).toBeVisible();
    await confirmAddress(page, family.email);
    await done.click();
    await expect(page.getByRole('heading', { name: 'Ko prima pomoć?' })).toBeVisible();
  });

  await test.step('1. contact, with a phone number that may be public', async () => {
    await page.getByLabel('Ime koje će ljudi videti').fill('Porodica Probna');
    await page.getByRole('textbox', { name: /^Broj telefona/ }).fill('060 000 12 34');
    await page.getByRole('checkbox', { name: /broj telefona/i }).check();
    await page.getByLabel('Kada Vam odgovara').fill('Posle 17 časova');
    await picture(page, 'kontakt');
    await page.getByRole('button', { name: 'Sačuvaj i nastavi' }).click();
    await expect(page).toHaveURL(/\/prijavi-stetu\/[0-9a-f-]+\/steta$/);
  });

  await test.step('2. damage', async () => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Šta se dogodilo?');
    await page.getByLabel('Naslov projekta').fill('Obnova krova i prozora');
    await page.getByRole('checkbox').first().check();
    await page
      .getByLabel('Šta se dogodilo i šta je oštećeno?')
      .fill('Oštećen je krov nad spavaćim sobama, a popucala su i stakla na četiri prozora.');
    await page.getByLabel('Približna lokacija').fill('blizu škole');
    await page.getByRole('radio').first().check();
    await picture(page, 'steta');
    await page.getByRole('button', { name: 'Sačuvaj i nastavi' }).click();
    await expect(page).toHaveURL(/\/fotografije$/);
  });

  await test.step('3. photographs', async () => {
    await page
      .getByLabel('Dodaj fotografije')
      .setInputFiles([photo('krov.jpg'), photo('prozori.jpg')]);
    await expect(page.getByRole('heading', { name: 'Dodate fotografije (2)' })).toBeVisible();
    await picture(page, 'fotografije');
    await page.getByRole('link', { name: 'Nastavi', exact: true }).click();
    await expect(page).toHaveURL(/\/materijal$/);
  });

  await test.step('4. materials', async () => {
    await picture(page, 'materijal-prazno');
    await page.getByRole('button', { name: 'Dodaj materijal' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Koji materijal Vam je potreban?').selectOption({ label: 'Crep' });
    await dialog.getByLabel('Koliko Vam ukupno treba?').fill('200');
    await picture(page, 'materijal-prozor');
    await dialog.getByRole('button', { name: 'Sačuvaj i dodaj još' }).click();
    await expect(dialog.getByText('Dodato: Crep')).toBeVisible();
    await dialog.getByLabel('Koji materijal Vam je potreban?').selectOption({ label: 'Prozori' });
    await dialog.getByLabel('Koliko Vam ukupno treba?').fill('4');
    await dialog.getByRole('button', { name: 'Sačuvaj', exact: true }).click();
    await expect(dialog).toBeHidden();
    await picture(page, 'materijal');
    await page.getByRole('link', { name: 'Nastavi', exact: true }).click();
    await expect(page).toHaveURL(/\/usluge$/);
  });

  await test.step('5. services', async () => {
    await page.getByRole('button', { name: 'Dodaj uslugu' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Koja usluga Vam je potrebna?').selectOption({ index: 1 });
    await dialog.getByLabel('Naziv').fill('Popravka krova nad spavaćim sobama');
    await dialog.getByLabel('Koliki je posao?').fill('Oko 40 m²');
    await picture(page, 'usluge-prozor');
    await dialog.getByRole('button', { name: 'Sačuvaj', exact: true }).click();
    await expect(dialog).toBeHidden();
    await picture(page, 'usluge');
    await page.getByRole('link', { name: 'Nastavi', exact: true }).click();
    await expect(page).toHaveURL(/\/pregled$/);
  });

  await test.step('6. review', async () => {
    const send = page.getByRole('button', { name: 'Pošalji prijavu na pregled' });
    await expect(send).toBeVisible();

    // Nothing is published without an explicit yes.
    await send.click();
    await expect(page).toHaveURL(/\/pregled$/);
    await picture(page, 'pregled-bez-saglasnosti');

    await page.getByRole('checkbox').first().check();
    await send.click();
    await expect(page).toHaveURL(/\/nalog\/projekti\/[0-9a-f-]+$/);
    await expect(page.getByText('Prijava je poslata.')).toBeVisible();
    await picture(page, 'poslato');
    dashboard = new URL(page.url()).pathname;
  });

  // Everybody has a browser of their own: no cookies are shared between the family, the
  // administrator and the visitor.
  const admin = await (await browser.newContext()).newPage();
  const visitor = await (await browser.newContext()).newPage();

  await test.step('an administrator reviews and publishes it', async () => {
    await signIn(admin, ADMIN, /\/admin$/);
    await picture(admin, 'admin-pocetna');
    await admin.getByRole('link', { name: /^Projekti koji čekaju pregled/ }).click();
    await expect(admin).toHaveURL(/status=pending_review/);
    await picture(admin, 'admin-projekti');
    await admin.locator(`a[href="${dashboard.replace('/nalog/', '/admin/')}"]`).click();
    await expect(admin.getByRole('heading', { level: 1 })).toHaveText('Obnova krova i prozora');
    await picture(admin, 'admin-pregled');
    await admin.getByRole('button', { name: 'Odobri i objavi' }).click();
    await picture(admin, 'admin-odobravanje');
    await admin.getByRole('dialog').getByRole('button', { name: 'Objavi' }).click();
    await expect(admin.getByText('Projekat je objavljen. Porodica je obaveštena.')).toBeVisible();

    expect(await messageFor(family.email, /objavljen/i)).toContain('/projekti/');
    publicPage = await linkFor(family.email, /objavljen/i, /^\/projekti\//);
  });

  await test.step('a visitor finds it, and sees the number only after asking for it', async () => {
    await visitor.goto('/projekti');
    await visitor.locator(`a[href="${publicPage}"]`).click();
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Obnova krova i prozora');
    expect(await visitor.content()).not.toContain('0001234');
    await picture(visitor, 'javna-stranica');

    const response = await visitor.request.get(publicPage);
    const html = await response.text();
    expect(html).toContain('Porodica Probna');
    for (const secret of [family.email, family.name, '0600001234', '38160', '060 000']) {
      expect(html, `The page must not contain ${secret}`).not.toContain(secret);
    }

    await visitor.locator('#kontakt').getByRole('button', { name: 'Pozovi porodicu' }).click();
    await expect(visitor.locator('#kontakt a[href^="tel:"]')).toHaveAttribute(
      'href',
      'tel:+381600001234',
    );
  });

  await test.step('a visitor offers a part of what is needed, without an account', async () => {
    await need(visitor, 'Prozori')
      .getByRole('button', { name: /^Mogu da pomognem/ })
      .click();
    const dialog = visitor.getByRole('dialog');
    await dialog.getByLabel('Šta možete da ponudite?').fill('Dva bela PVC prozora, nekorišćena.');
    await dialog.getByLabel('Koliko?').fill('2');
    await dialog.getByLabel('Vaše ime ili naziv firme').fill(donor.name);
    await dialog.getByLabel('E-pošta').fill(donor.email);
    await dialog.getByRole('checkbox').check();
    await picture(visitor, 'ponuda');
    await dialog.getByRole('button', { name: 'Pošalji ponudu porodici' }).click();
    await expect(dialog.getByText(/Porodica je dobila Vašu ponudu/)).toBeVisible();
    await dialog.getByRole('button', { name: 'U redu' }).click();

    // An offer is only a message: the number of windows on the page stays the same.
    await visitor.reload();
    await expect(need(visitor, 'Prozori')).toContainText(/Još potrebno:\s*4 komada/);
  });

  await test.step('the family accepts the offer', async () => {
    expect(await messageFor(family.email, /nova ponuda pomoći/i)).toContain(donor.name);
    await page.goto(dashboard);
    await expect(page.getByText('1 ponuda čeka Vaš odgovor')).toBeVisible();
    await page.getByRole('link', { name: 'Pogledaj ponude' }).click();
    await expect(page.getByRole('heading', { name: donor.name })).toBeVisible();
    await picture(page, 'ponude');
    await page.getByRole('button', { name: /^Prihvatam/ }).click();
    await expect(page.getByText(/Ponuda je prihvaćena/)).toBeVisible();
    await messageFor(donor.email, /prihvatila/i);
    await visitor.reload();
    await expect(need(visitor, 'Prozori')).toContainText(/Još potrebno:\s*4 komada/);
  });

  await test.step('the family confirms what has really arrived', async () => {
    await page.getByRole('button', { name: /^Pomoć je stigla/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Koliko je stiglo?').fill('2');
    await picture(page, 'prijem');
    await dialog.getByRole('button', { name: 'Potvrdi prijem' }).click();
    await expect(dialog).toBeHidden();

    await visitor.reload();
    await expect(need(visitor, 'Prozori')).toContainText(/Potvrđeno:\s*2 komada/);
    await expect(need(visitor, 'Prozori')).toContainText(/Još potrebno:\s*2 komada/);
    await expect(need(visitor, 'Prozori')).toContainText('Delimično');
    // Who helped stays between the family and the donor.
    expect(await visitor.content()).not.toContain(donor.name);
  });

  await test.step('the family confirms the work', async () => {
    await page.goto(`${dashboard}/usluge`);
    await page.getByRole('button', { name: /^Potvrdi urađen posao/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog
      .getByLabel('Šta je tačno urađeno?')
      .fill('Popravljen je krov nad spavaćim sobama.');
    await picture(page, 'posao');
    await dialog.getByRole('button', { name: 'Potvrdi', exact: true }).click();
    await expect(dialog).toBeHidden();
    await picture(page, 'usluge-posle');

    await page.goto(`${dashboard}/primljeno`);
    await expect(page.getByRole('listitem').filter({ hasText: 'Prozori' })).toContainText(
      '2 komada',
    );
    await picture(page, 'primljeno');
  });

  await test.step('the family finishes the rebuilding', async () => {
    await page.goto(dashboard);
    await picture(page, 'pregled-projekta');
    await page.getByRole('button', { name: 'Obnova je završena' }).click();
    const dialog = page.getByRole('dialog');
    // The roof tiles and two windows have never been confirmed.
    await expect(dialog).toContainText('Za 2 stavke niste potvrdili da je sve stiglo.');
    await dialog.getByRole('checkbox').check();
    await picture(page, 'zavrsetak');
    await dialog.getByRole('button', { name: 'Da, obnova je završena' }).click();
    await expect(page.getByText(/Čestitamo!/)).toBeVisible();

    await visitor.reload();
    await expect(
      visitor.getByText('Obnova je završena i kontakt više nije objavljen.'),
    ).toBeVisible();
    await expect(visitor.getByRole('button', { name: 'Pozovi porodicu' })).toHaveCount(0);
    await expect(visitor.getByRole('button', { name: /^Mogu da pomognem/ })).toHaveCount(0);
    const arrived = visitor.getByRole('region', { name: 'Šta je obezbeđeno' });
    await expect(arrived.getByRole('listitem')).toHaveText([
      /^Prozori\s*2 komada$/,
      'Popravka krova nad spavaćim sobama',
    ]);
    await picture(visitor, 'javna-stranica-zavrseno');
  });
});

/** One need on the public page of a project. */
function need(page: Page, title: string): Locator {
  return page
    .locator('li[id^="potreba-"]')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) });
}

/** People open the message in their mail application, so the link opens in a tab of its own. */
async function confirmAddress(page: Page, email: string): Promise<void> {
  const tab = await page.context().newPage();
  await tab.goto(await linkFor(email, /potvrdi/i, /^\/potvrda-adrese$/));
  await expect(tab.getByText(/potvrđena/i).first()).toBeVisible();
  await tab.close();
}
