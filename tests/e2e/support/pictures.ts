import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type Page, test } from '@playwright/test';

const FOLDER = process.env.E2E_SCREENSHOTS;
const counts = new Map<string, number>();

/** Keeps a picture of the page when somebody asked for them with E2E_SCREENSHOTS. */
export async function picture(page: Page, name: string): Promise<void> {
  if (!FOLDER) return;
  const { project, titlePath } = test.info();
  const story = titlePath[0]?.replace(/\.spec\.ts$/, '') ?? 'page';
  const key = `${project.name}-${story}`;
  const number = (counts.get(key) ?? 0) + 1;
  counts.set(key, number);
  mkdirSync(FOLDER, { recursive: true });
  const file = `${key}-${String(number).padStart(2, '0')}-${name}.png`;
  await page.screenshot({ path: join(FOLDER, file), fullPage: true });
}
