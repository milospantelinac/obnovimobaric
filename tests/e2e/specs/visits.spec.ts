import type { AdminVisit, Paginated } from '@obnovimo/shared';
import { ADMIN } from '../support/people.js';
import { Someone } from '../support/someone.js';
import { expect, test } from '../support/test.js';

/** An ordinary phone, with a version that nobody else in these tests has. Headless Chrome is a bot. */
const phone = (version: number): string =>
  `Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version}.0.0.0 Mobile Safari/537.36`;

test('a visit is counted with its source, and without private pages', async ({ browser }) => {
  const admin = await Someone.signedIn(browser, ADMIN);
  const marker = `/projekti?utm_source=tiktok&q=tajna`;
  const context = await browser.newContext({ userAgent: phone(140) });
  const page = await context.newPage();
  const sent: unknown[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/v1/visits')) sent.push(request.postDataJSON());
  });

  const recorded = page.waitForResponse((response) => response.url().endsWith('/api/v1/visits'));
  await page.goto(marker);
  expect((await recorded).status()).toBe(204);
  await expect(page.locator('html[data-ready]')).toBeAttached();
  const second = page.waitForResponse((response) => response.url().endsWith('/api/v1/visits'));
  await page.locator('footer').getByRole('link', { name: 'Ko nudi pomoć' }).click();
  await second;
  expect(sent).toEqual([{ path: '/projekti', campaign: 'tiktok' }, { path: '/ko-nudi-pomoc' }]);
  expect(await context.cookies()).toEqual([]);

  const { items } = await admin.api<Paginated<AdminVisit>>(
    'GET',
    '/admin/visits?source=tiktok&period=24h',
  );
  expect(items.some((visit) => visit.landingPath === '/projekti' && visit.pageViews >= 2)).toBe(
    true,
  );

  // Private pages aren't reported at all.
  await page.goto('/nalog');
  await expect(page).toHaveURL(/\/prijava/);
  expect(sent.map((visit) => (visit as { path: string }).path)).not.toContain('/nalog');
});

test('the statistics can be narrowed to one source', async ({ browser }) => {
  const { page } = await Someone.signedIn(browser, ADMIN);
  await page.goto('/admin/statistika?period=30d');
  await expect(page.getByRole('img', { name: /^Posete, poslednjih 30 dana/ })).toBeVisible();
  await page.getByRole('link', { name: /^Facebook/ }).click();
  await expect(page).toHaveURL(/source=facebook/);
  await expect(page.getByRole('link', { name: /^Facebook.*ukloni filter/ })).toBeVisible();
  await page.getByRole('link', { name: /ukloni filter/ }).click();
  await expect(page).not.toHaveURL(/source=/);
  await expect(page).toHaveURL(/period=30d/);
});
