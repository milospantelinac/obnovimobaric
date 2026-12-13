import { picture } from '../support/pictures.js';
import { publishedProject } from '../support/someone.js';
import { expect, test } from '../support/test.js';

/** Finding a family to help: filters that can be shared, and what search engines see. */

const openFilters = async (page: import('@playwright/test').Page): Promise<void> => {
  // On a phone the filters are folded above the results.
  const button = page.getByRole('button', { name: /^Još filtera/ });
  if (await button.isVisible()) await button.click();
};

test('a material leads to the families that need it', async ({ page }) => {
  await page.goto('/materijal');
  await page.getByRole('link', { name: 'Crep', exact: true }).click();
  await expect(page).toHaveURL('/materijal?category=crep');
  // The overview of all categories stays until the needs have arrived.
  await expect(page.getByRole('heading', { name: /^\d+ potreb.*: Crep$/ })).toBeVisible();
  const results = page.locator('section[aria-labelledby="results-title"]');
  const total = await results.getByRole('listitem').count();

  await openFilters(page);
  await page.getByLabel('Najmanje').fill('1000000');
  await page.getByRole('button', { name: 'Prikaži rezultate' }).click();
  await expect(page).toHaveURL(/minQuantity=1000000/);
  await expect(page.getByRole('heading', { name: 'Nema takvih potreba' })).toBeVisible();

  await page.goBack();
  await expect(results.getByRole('listitem')).toHaveCount(total);
  await results.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/projekti\/[a-z0-9-]+/);
});

test('filters stay in the address, so a list can be shared', async ({ page, browser }) => {
  await page.goto('/projekti');
  await openFilters(page);
  await page.getByRole('checkbox', { name: 'Materijal' }).check();
  await page.getByLabel('Prioritet').selectOption({ label: 'Hitno' });
  await page.getByRole('button', { name: 'Prikaži rezultate' }).click();
  await expect(page).toHaveURL(/priority=urgent/);
  await expect(page).toHaveURL(/type=material/);
  const { total } = (await (
    await page.request.get('/api/v1/projects?type=material&priority=urgent')
  ).json()) as { total: number };
  const found = new RegExp(`^\\s*${total} projek`);
  await expect(page.locator('#results-title')).toHaveText(found);
  await picture(page, 'filteri');

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(page.url());
  await expect(friend.locator('#results-title')).toHaveText(found);
  await openFilters(friend);
  await expect(friend.getByRole('checkbox', { name: 'Materijal' })).toBeChecked();
  await friend.getByRole('link', { name: 'Poništi filtere' }).click();
  await expect(friend).toHaveURL('/projekti');
});

test('filters also work without scripts', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/projekti');
  await page.getByLabel('Pretraga').fill('crep');
  await page.getByRole('button', { name: 'Prikaži rezultate' }).click();
  await expect(page).toHaveURL(/q=crep/);
  await expect(page.locator('#results-title')).toBeVisible();
});

test('search engines see public projects, and nothing private', async ({ browser, page }) => {
  const { family, project } = await publishedProject(browser);
  const address = `/projekti/${project.slug}`;
  await page.goto(address);

  const meta = (name: string) =>
    page.locator(`meta[name="${name}"], meta[property="${name}"]`).getAttribute('content');
  expect(
    new URL((await page.locator('link[rel="canonical"]').getAttribute('href')) ?? '').pathname,
  ).toBe(address);
  expect(await meta('og:title')).toContain(project.title);
  expect(await meta('og:image')).toMatch(/\/share$/);
  expect(
    await page
      .locator('meta[name="robots"]')
      .getAttribute('content')
      .catch(() => null),
  ).not.toBe('noindex');
  const head = await page.locator('head').innerHTML();
  const data = (await page.locator('script[type="application/ld+json"]').allTextContents()).join();
  expect(data).toContain('BreadcrumbList');
  for (const secret of [family.person.email, family.person.name, '7788', '77 88', 'tel:']) {
    expect(head + data).not.toContain(secret);
  }

  await page.goto('/prijava?nastavi=/nalog');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

/** Without demo data both files list the site, which apps/frontend/tests/search-engines.spec.ts checks. */
test('made-up families are kept away from search engines', async ({ page }) => {
  const { isDemo } = (await (await page.request.get('/api/v1/initiative')).json()) as {
    isDemo: boolean;
  };
  expect(isDemo, 'these tests run on a site with demo data').toBe(true);
  expect(await (await page.request.get('/robots.txt')).text()).toBe('User-agent: *\nDisallow: /\n');
  expect(await (await page.request.get('/sitemap.xml')).text()).not.toContain('<loc>');
  await page.goto('/');
  await expect(page.getByText('Probna verzija sajta.')).toBeVisible();
});
