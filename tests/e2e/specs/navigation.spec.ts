import { picture } from '../support/pictures.js';
import { expect, test } from '../support/test.js';

test.describe('the menu on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'Larger screens show all links at once.');

  test('opens, closes and leads to every main page', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html[data-ready]')).toBeAttached();
    const menu = page.locator('summary', { hasText: 'Meni' });
    const link = page.getByRole('banner').getByRole('link', { name: 'Potrebne usluge' });
    await expect(link).toBeHidden();

    await menu.click();
    await expect(link).toBeVisible();
    await picture(page, 'meni');
    await page.keyboard.press('Escape');
    await expect(link).toBeHidden();
    await expect(menu).toBeFocused();

    await page.keyboard.press('Enter');
    await link.click();
    await expect(page).toHaveURL('/usluge');
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(link).toBeHidden();
  });

  test('also opens without scripts', async ({ browser }) => {
    const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
    await page.goto('/');
    await page.locator('summary', { hasText: 'Meni' }).click();
    await page.getByRole('banner').getByRole('link', { name: 'Kako pomoći?' }).click();
    await expect(page).toHaveURL('/kako-pomoci');
  });
});

test('the keyboard jumps over the navigation', async ({ page }) => {
  await page.goto('/projekti');
  await expect(page.locator('html[data-ready]')).toBeAttached();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Pređi na sadržaj' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});
