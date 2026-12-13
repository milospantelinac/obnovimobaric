import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

/** Nothing sticks out of the screen, and the header keeps to the margins of the page. */
async function expectToFit(page: Page): Promise<void> {
  const found = await page.evaluate(() => {
    const { clientWidth, scrollWidth } = document.documentElement;
    const header = document.querySelector('header .shell');
    const margin = header ? Number.parseFloat(getComputedStyle(header).paddingRight) : 0;
    const limit = (header?.getBoundingClientRect().right ?? 0) - margin;
    const right = Math.max(
      0,
      ...Array.from(header?.children ?? [], (child) => child.getBoundingClientRect().right),
    );
    return {
      width: clientWidth,
      tooWide: Math.max(0, scrollWidth - clientWidth),
      headerTooWide: Math.max(0, Math.round(right - limit)),
    };
  });
  expect(found, 'pixels outside the page').toEqual({
    width: found.width,
    tooWide: 0,
    headerTooWide: 0,
  });
}

/** WCAG 2.2 AA as far as a machine can check it, and that nothing is wider than the screen. */
export async function inspect(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const found = violations.map(
    ({ id, help, nodes }) =>
      `${id}: ${help}\n${nodes.map(({ target, failureSummary }) => `  ${target.join(' ')} – ${failureSummary?.split('\n')[1]?.trim()}`).join('\n')}`,
  );
  expect(found, 'accessibility').toEqual([]);

  await expectToFit(page);
  const size = page.viewportSize();
  if (test.info().project.use.isMobile && size) {
    const enlarge = (fontSize: string): Promise<void> =>
      page.evaluate((value) => void (document.documentElement.style.fontSize = value), fontSize);
    await test.step('text of double size', async () => {
      await enlarge('200%');
      await expectToFit(page);
      await enlarge('');
    });
    // The narrowest screen that WCAG asks for (1.4.10), and the oldest phones still in use.
    await test.step('a screen of 320 pixels', async () => {
      await page.setViewportSize({ width: 320, height: 568 });
      await expectToFit(page);
      await page.setViewportSize(size);
    });
  }

  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page).toHaveTitle(/\S/);
}
