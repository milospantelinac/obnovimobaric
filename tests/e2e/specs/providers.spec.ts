import type { OwnProvider } from '@obnovimo/shared';
import { inspect } from '../support/inspection.js';
import { ADMIN } from '../support/people.js';
import { picture } from '../support/pictures.js';
import { Someone } from '../support/someone.js';
import { expect, test } from '../support/test.js';

/** Families without a project find somebody who offers help, and call. */

/** A button with a name that only screen readers get. Some browsers put a space before the colon. */
const said = (label: string, name: string): RegExp => new RegExp(`^${label} ?: ${name}$`);

test('a craftsman gets on the public list, takes a break and leaves', async ({
  browser,
  page: visitor,
}) => {
  const craftsman = await Someone.registered(browser, 'Petar Primer', 'PROVIDER');
  const admin = await Someone.signedIn(browser, ADMIN);
  const name = `Majstor ${craftsman.person.email.slice(6, 16)}`;
  const address = `/ko-nudi-pomoc?q=${encodeURIComponent(name)}`;
  const card = visitor
    .getByRole('listitem')
    .filter({ has: visitor.getByRole('heading', { name }) });

  const { page } = craftsman;
  await page.goto('/nalog/nudim-pomoc');
  await page.getByRole('radio', { name: 'Privatno lice' }).check();
  await page.getByLabel('Ime koje će ljudi videti').fill(name);
  await page.getByRole('checkbox', { name: 'Majstorske usluge' }).check();
  await page.getByLabel('Opišite ponudu').fill('Popravljam krovove i oluke, imam svoj alat.');
  await page.getByLabel('Gde ste ili dokle možete da dođete?').fill('Obrenovac i okolina');
  await page.getByRole('textbox', { name: 'Broj telefona' }).fill('060 000 55 66');
  await page.getByRole('button', { name: 'Pošalji na pregled' }).click();
  await expect(page.getByText('Bez ove saglasnosti', { exact: false }).first()).toBeVisible();
  await page.getByRole('checkbox', { name: /^Pomoć nudim besplatno/ }).check();
  await page.getByRole('button', { name: 'Pošalji na pregled' }).click();
  await expect(page.getByText('Ponuda čeka pregled')).toBeVisible();
  await picture(page, 'moja-javna-ponuda');
  await inspect(page);

  await visitor.goto(address);
  await expect(visitor.getByRole('heading', { name: 'Nema takvih ponuda' })).toBeVisible();

  await admin.page.goto(`/admin/ponudjaci?q=${encodeURIComponent(name)}`);
  await admin.page.getByRole('button', { name: said('Objavi', name) }).click();
  await expect(admin.page.getByText(`Ponuda je na javnom spisku: ${name}.`)).toBeVisible();

  await visitor.reload();
  await expect(card).toBeVisible();
  // The number isn't in the page until somebody asks for it.
  expect(await visitor.content()).not.toMatch(/060 000 5566|600005566/);
  await card.getByRole('button', { name: said('Pozovi', name) }).click();
  await expect(card.getByRole('link', { name: /060 000 5566/ })).toHaveAttribute(
    'href',
    'tel:+381600005566',
  );
  await picture(visitor, 'ko-nudi-pomoc-broj');

  await page.reload();
  await page.getByRole('button', { name: 'Pauziraj ponudu' }).click();
  await expect(page.getByText('Ponuda je na pauzi')).toBeVisible();
  await visitor.reload();
  await expect(card).toHaveCount(0);

  await page.getByRole('button', { name: 'Ponovo uključi ponudu' }).click();
  await expect(page.getByText('Ponuda je na javnom spisku')).toBeVisible();
  await page.getByRole('button', { name: 'Obriši ponudu' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Obriši ponudu' }).click();
  await expect(page.getByText('Ponuda i broj telefona su obrisani sa sajta.')).toBeVisible();
  expect((await craftsman.send('GET', '/providers/mine')).status()).toBe(404);
});

test('a reported offer leads an administrator to it', async ({ browser, page: visitor }) => {
  const owner = await Someone.registered(browser, 'Ana Primer', 'PROVIDER');
  const admin = await Someone.signedIn(browser, ADMIN);
  const name = `Stovarište ${owner.person.email.slice(6, 16)}`;
  const { id } = await owner.api<OwnProvider>('PUT', '/providers/mine', {
    kind: 'COMPANY',
    name,
    assistanceTypes: ['MATERIAL'],
    description: 'Crep i letve iz zaliha, sa dostavom.',
    area: 'Barič',
    phone: '060 000 55 77',
    contactHours: '',
    contactMethods: ['PHONE_CALL'],
    publicConsent: true,
  });
  await admin.api('POST', `/admin/providers/${id}/review`, { status: 'PUBLISHED' });

  await visitor.goto(`/ko-nudi-pomoc?q=${encodeURIComponent(name)}`);
  await visitor.getByRole('link', { name: said('Prijavi problem', name) }).click();
  await expect(visitor.getByText('Prijava se odnosi na ponudu pomoći')).toBeVisible();
  await expect(visitor.getByText(name, { exact: true })).toBeVisible();
  await visitor.getByRole('radio', { name: 'Traži se novac ili uplata na račun' }).check();
  await visitor.getByLabel('Opišite šta ste primetili').fill('Traže da im se unapred plati crep.');
  await visitor.getByRole('button', { name: 'Pošalji prijavu' }).click();
  await expect(visitor.getByText('Prijava je primljena')).toBeVisible();

  await admin.page.goto('/admin/prijave');
  await admin.page.getByRole('link', { name: `Ponuda pomoći: ${name}` }).click();
  await expect(admin.page.getByRole('heading', { name })).toBeVisible();
});
