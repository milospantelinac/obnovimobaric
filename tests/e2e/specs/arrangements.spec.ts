import type { OwnerOffer, Paginated } from '@obnovimo/shared';
import { messageFor } from '../support/mailbox.js';
import { newPerson } from '../support/people.js';
import { picture } from '../support/pictures.js';
import { publishedProject, Someone } from '../support/someone.js';
import { expect, test } from '../support/test.js';

test('a family marks what is arranged and what has arrived', async ({ browser, page: visitor }) => {
  const { family, project } = await publishedProject(browser);
  const { page } = family;
  await page.goto(`/nalog/projekti/${project.id}`);
  await page.getByRole('link', { name: 'Označi šta je stiglo' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Da li je nešto stiglo?');

  await page.getByRole('button', { name: /^Dogovoreno je/ }).click();
  await expect(page.getByRole('button', { name: /^Ipak nije dogovoreno/ })).toBeVisible();
  await visitor.goto(`/projekti/${project.slug}`);
  await expect(visitor.getByText('Dogovoreno', { exact: true })).toBeVisible();
  await expect(visitor.getByText('pomoć još nije stigla')).toBeVisible();
  await picture(visitor, 'dogovoreno');

  await page.getByRole('button', { name: /^Stiglo je/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Koliko je stiglo?').fill('60');
  await dialog.getByRole('button', { name: 'Potvrdi prijem' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('još 40 komada')).toBeVisible();
  // For the rest nobody has agreed on anything yet.
  await expect(page.getByRole('button', { name: /^Dogovoreno je/ })).toBeVisible();
  await picture(page, 'sta-je-stiglo');

  await page.getByRole('button', { name: 'Ništa još nije stiglo' }).click();
  await expect(page).toHaveURL(new RegExp(`/nalog/projekti/${project.id}$`));
});

test('a company takes over two houses with one offer', async ({ browser, page }) => {
  const first = await publishedProject(browser, {
    title: `Krov ${newPerson('').email.slice(6, 14)}`,
  });
  const second = await publishedProject(browser, {
    title: `Krov ${newPerson('').email.slice(6, 14)}`,
  });
  const company = await Someone.registered(browser, 'Primer gradnja', 'ORGANIZATION');

  await page.goto('/spisak-za-firme?po=kuca');
  for (const { project } of [first, second]) {
    await page.getByRole('button', { name: new RegExp(`^Izaberi sve.*${project.title}`) }).click();
  }
  await expect(page.getByText('Izabrane 2 stavke')).toBeVisible();

  // The choice is still there after signing in.
  await page.getByRole('button', { name: 'Možemo da obezbedimo' }).click();
  await expect(page).toHaveURL(/\/prijava/);
  await page.getByLabel('E-pošta').fill(company.person.email);
  await page.getByLabel('Lozinka', { exact: true }).fill(company.person.password);
  await page.getByRole('button', { name: 'Prijavi se' }).click();
  await expect(page).toHaveURL(/\/spisak-za-firme/);
  await page.getByRole('button', { name: 'Možemo da obezbedimo' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Crep')).toHaveCount(2);
  await expect(dialog.getByLabel('Crep').first()).toHaveValue('100');
  await dialog.getByLabel('Crep').first().fill('70');
  await dialog.getByLabel('Poruka za porodice').fill('Poklanjamo nov crep i dovozimo ga.');
  await dialog.getByRole('checkbox', { name: /Politika privatnosti/ }).check();
  await picture(page, 'ponuda-firme');
  await dialog.getByRole('button', { name: 'Pošalji ponudu' }).click();
  await expect(dialog.getByText('Poslali smo 2 ponude za 2 kuće.')).toBeVisible();
  await dialog.getByRole('button', { name: 'U redu' }).click();
  await expect(page.getByText('Izabrane 2 stavke')).toBeHidden();

  const amounts: (number | null)[] = [];
  for (const { family, project } of [first, second]) {
    const { items } = await family.api<Paginated<OwnerOffer>>(
      'GET',
      `/projects/${project.id}/offers`,
    );
    expect(items).toHaveLength(1);
    amounts.push(items[0]?.quantity ?? null);
    expect(await messageFor(family.person.email, /nova ponuda pomoći/i)).toContain(
      'Primer gradnja',
    );
  }
  expect(amounts.sort()).toEqual([100, 70]);
  expect(await messageFor(company.person.email, /prosleđena porodicama/i)).toContain('2 kuće');
});

test('the list for companies can be downloaded', async ({ page }) => {
  await page.goto('/spisak-za-firme');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Preuzmi za Excel' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('potrebe-porodica.xlsx');
});

test('reminders can be switched off', async ({ browser }) => {
  const { page } = await Someone.registered(browser, 'Jovana Primer');
  await page.goto('/nalog/podesavanja#podsetnici');
  await page.getByRole('button', { name: 'Isključi podsetnike' }).click();
  await expect(page.getByRole('button', { name: 'Uključi podsetnike' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Uključi podsetnike' })).toBeVisible();
});

test('every place that takes reports of damage also names the official one', async ({ page }) => {
  for (const path of ['/', '/prijavi-stetu']) {
    await page.goto(path);
    await page.getByRole('link', { name: 'Gde i kako se prijavljuje šteta' }).click();
    await expect(page).toHaveURL(/\/prijava-opstini$/);
  }
  await expect(page.getByText('19. februara 2027.').first()).toBeVisible();
});
