import { expect, type Page, test } from '@playwright/test';
import { captchaHeader } from './captcha.js';
import type { Person } from './people.js';

const origin = (): string => {
  const { baseURL } = test.info().project.use;
  if (!baseURL) throw new Error('The address of the site is missing.');
  return new URL(baseURL).origin;
};

/**
 * Signs somebody in without opening the form, for tests that are about something else. The cookies
 * are shared with the browser, so the next page opens for that person.
 */
export async function beSignedIn(page: Page, person: Person): Promise<void> {
  const response = await page.request.post('/api/v1/auth/login', {
    data: { email: person.email, password: person.password },
    headers: { origin: origin(), ...(await captchaHeader(page.request)) },
  });
  expect(response.status(), `signing in ${person.email}`).toBe(200);
}

/** What the API answers to the person who is signed in on this page. */
export async function read<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(`/api/v1${path}`);
  expect(response.status(), `GET ${path}`).toBe(200);
  return (await response.json()) as T;
}
