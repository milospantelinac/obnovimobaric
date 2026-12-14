import type { Page } from '@playwright/test';
import { picture } from '../support/pictures.js';
import { publishedProject } from '../support/someone.js';
import { expect, test } from '../support/test.js';

/** What a family takes back has to disappear at once, everywhere. */

const NUMBER = ['060 000 77 88', '060 000 7788', '0600007788', '+381600007788'];
async function expectNoNumber(page: Page, address: string): Promise<void> {
  const html = await (await page.request.get(address)).text();
  for (const number of NUMBER) expect(html).not.toContain(number);
}

test('a family withdraws its phone number', async ({ browser, page: visitor }) => {
  const { family, project } = await publishedProject(browser);
  const address = `/projekti/${project.slug}`;
  await visitor.goto(address);
  const contact = visitor.locator('#kontakt');
  await contact.getByRole('button', { name: 'Pozovi porodicu' }).click();
  await expect(contact.getByText('060 000 7788')).toBeVisible();

  await family.page.goto(`/nalog/projekti/${project.id}/kontakt`);
  await family.page.getByRole('button', { name: 'Povuci broj telefona' }).click();
  await expect(family.page.getByText('Broj telefona trenutno nije javan.')).toBeVisible();

  await visitor.reload();
  await expect(contact.getByText('Porodica nije objavila broj telefona.')).toBeVisible();
  await expect(visitor.getByRole('button', { name: 'Pozovi porodicu' })).toHaveCount(0);
  await expectNoNumber(visitor, address);
  const reveal = await visitor.request.post(`/api/v1/projects/${project.id}/contact/reveal`, {
    headers: { origin: new URL(visitor.url()).origin },
  });
  expect(reveal.status()).toBe(404);

  // Help is still possible: people leave their own number instead.
  await visitor.getByRole('button', { name: /^Mogu da pomognem/ }).click();
  await expect(visitor.getByRole('heading', { name: 'Ostavite ponudu' })).toBeVisible();
});

test('a family hides its project and brings it back', async ({ browser, page: visitor }) => {
  const { family, project } = await publishedProject(browser, { title: 'Kuća koja se sakriva' });
  const address = `/projekti/${project.slug}`;
  const image = `/api/v1/media/${project.images[0]?.id}/small`;
  const inSearch = async () =>
    visitor
      .goto(`/projekti?q=${encodeURIComponent('Kuća koja se sakriva')}`)
      .then(() => visitor.locator(`a[href="${address}"]`).count());
  const inSitemap = async () =>
    (await (await visitor.request.get('/api/v1/projects/sitemap')).text()).includes(project.slug);
  expect(await inSearch()).toBe(1);
  expect(await inSitemap()).toBe(true);

  await family.page.goto(`/nalog/projekti/${project.id}`);
  await family.page.getByRole('button', { name: 'Sakrij projekat' }).click();
  await family.page
    .getByRole('dialog')
    .getByRole('button', { name: 'Sakrij', exact: true })
    .click();
  await expect(family.page.getByText(/^Projekat je sakriven/)).toBeVisible();

  expect((await visitor.goto(address))?.status()).toBe(410);
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(
    'Ovaj projekat više nije javan',
  );
  await picture(visitor, 'nije-javan');
  expect((await visitor.request.get(image)).status()).toBe(404);
  expect(await inSearch()).toBe(0);
  expect(await inSitemap()).toBe(false);
  await expectNoNumber(visitor, address);

  // The number comes back with the project, so the family reads that before it decides.
  await expect(family.page.getByText(/ponovo biti javan i Vaš broj telefona/)).toBeVisible();
  await family.page.getByRole('button', { name: 'Ponovo prikaži' }).click();
  await expect(family.page.getByText('Projekat je ponovo javan.')).toBeVisible();
  expect((await visitor.goto(address))?.status()).toBe(200);
  expect((await visitor.request.get(image)).status()).toBe(200);
});

test('a family asks for its account to be deleted, and changes its mind', async ({
  browser,
  page: visitor,
}) => {
  const { family, project } = await publishedProject(browser);
  const { page, person } = family;
  const address = `/projekti/${project.slug}`;
  await page.goto('/nalog/podesavanja');
  await page.getByRole('button', { name: 'Obriši nalog' }).click();
  const dialog = page.getByRole('dialog');

  await dialog.getByLabel('Potvrdite lozinkom').fill('pogrešna lozinka');
  await dialog.getByRole('button', { name: 'Obriši nalog' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Lozinka nije ispravna.');
  expect((await visitor.request.get(address)).status()).toBe(200);

  await dialog.getByLabel('Potvrdite lozinkom').fill(person.password);
  await picture(page, 'brisanje-naloga');
  await dialog.getByRole('button', { name: 'Obriši nalog' }).click();
  await expect(page.getByText(/^Nalog će biti obrisan/).first()).toBeVisible();
  expect((await visitor.request.get(address)).status()).toBe(410);
  await picture(page, 'nalog-se-brise');

  await page.getByRole('button', { name: /Otkaži brisanje|Zadrži nalog/ }).click();
  await expect(page.getByText(/^Nalog će biti obrisan/)).toHaveCount(0);
  await expect
    .poll(async () => (await visitor.request.get(address)).status(), { timeout: 10_000 })
    .not.toBe(404);
});

test.describe('somebody who is here for the first time', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('gets no cookies, and a notice that stays closed', async ({ page, context }) => {
    await page.goto('/');
    const notice = page.getByRole('region', { name: 'Obaveštenje o kolačićima' });
    await expect(notice).toBeVisible();
    await picture(page, 'obavestenje-o-kolacicima');
    await notice.getByRole('button', { name: 'U redu' }).click();
    await expect(notice).toBeHidden();

    for (const address of ['/', '/projekti', '/materijal', '/prijava', '/prijavi-stetu']) {
      await page.goto(address);
      await expect(page.locator('html[data-ready]')).toBeAttached();
      await expect(notice).toBeHidden();
    }
    expect(await context.cookies()).toEqual([]);
    const stored = await page.evaluate(() => Object.keys({ ...localStorage, ...sessionStorage }));
    // How far somebody has scrolled, for the "back" button. Gone when the tab is closed.
    expect(stored.filter((key) => key !== 'vue-router:scroll')).toEqual(['ob_cookie_notice']);
  });
});
