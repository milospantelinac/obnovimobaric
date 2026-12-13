import { randomBytes } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { DEMO_PASSWORD, DEMO_USERS } from '../../../apps/backend/src/cli/demo/data.js';

export interface Person {
  name: string;
  email: string;
  password: string;
}

/** Somebody who has never been on the site. The address is different in every run. */
export function newPerson(name: string): Person {
  const id = randomBytes(5).toString('hex');
  return {
    name,
    email: `proba-${id}@example.com`,
    password: `proba-${randomBytes(9).toString('hex')}`,
  };
}

export const ADMIN: Person = { ...DEMO_USERS.admin, password: DEMO_PASSWORD };
export const FAMILY: Person = { ...DEMO_USERS.jovanovic, password: DEMO_PASSWORD };
export const DONOR: Person = { ...DEMO_USERS.donor, password: DEMO_PASSWORD };
export const PROVIDER: Person = { ...DEMO_USERS.craftsman, password: DEMO_PASSWORD };
export const COMPANY: Person = { ...DEMO_USERS.company, password: DEMO_PASSWORD };

export async function signIn(page: Page, person: Person, destination: RegExp): Promise<void> {
  await page.goto('/prijava');
  await page.getByLabel('E-pošta').fill(person.email);
  await page.getByLabel('Lozinka', { exact: true }).fill(person.password);
  await page.getByRole('button', { name: 'Prijavi se' }).click();
  await expect(page).toHaveURL(destination);
}
