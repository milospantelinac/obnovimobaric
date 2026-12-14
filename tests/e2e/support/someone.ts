import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type {
  CategoryInfo,
  InitiativeInfo,
  OwnerProject,
  OwnerRequirement,
  SessionUser,
} from '@obnovimo/shared';
import type { RequirementInput } from '@obnovimo/shared/schemas';
import { type APIResponse, type Browser, expect, type Page, test } from '@playwright/test';
import { captchaHeader } from './captcha.js';
import { linkFor } from './mailbox.js';
import { ADMIN, newPerson, type Person } from './people.js';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
interface File {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

export const photo = (name: 'krov.jpg' | 'prozori.jpg'): string =>
  fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

/**
 * Somebody with a browser of their own. Whatever a test isn't about, they do directly through the
 * API, with the same rights and the same checks as in the browser.
 */
export class Someone {
  private constructor(
    readonly page: Page,
    readonly person: Person,
  ) {}

  /** Somebody who already has an account. */
  static async signedIn(browser: Browser, person: Person): Promise<Someone> {
    const someone = new Someone(await (await browser.newContext()).newPage(), person);
    const { email, password } = person;
    await someone.api('POST', '/auth/login', { email, password });
    return someone;
  }

  /** Somebody new, with a confirmed address. */
  static async registered(
    browser: Browser,
    name: string,
    accountType: 'FAMILY' | 'DONOR' | 'ORGANIZATION' | 'PROVIDER' = 'FAMILY',
  ): Promise<Someone> {
    const person = newPerson(name);
    const someone = new Someone(await (await browser.newContext()).newPage(), person);
    await someone.api<SessionUser>('POST', '/auth/register', {
      accountType,
      displayName: person.name,
      email: person.email,
      password: person.password,
      acceptTerms: true,
      acceptPrivacy: true,
    });
    const link = await linkFor(person.email, /potvrdi/i, /^\/potvrda-adrese$/);
    await someone.api('POST', '/auth/verify-email', { token: link.split('#')[1] });
    return someone;
  }

  /** A request that has to succeed. */
  async api<T = void>(method: Method, path: string, data?: unknown, file?: File): Promise<T> {
    const response = await this.send(method, path, data, file);
    const text = await response.text();
    expect(response.ok(), `${method} ${path}: ${response.status()} ${text}`).toBe(true);
    return (text ? JSON.parse(text) : undefined) as T;
  }

  async send(method: Method, path: string, data?: unknown, file?: File): Promise<APIResponse> {
    const cookies = await this.page.context().cookies();
    const csrf = cookies.find(({ name }) => name.endsWith('ob_csrf'))?.value;
    return this.page.request.fetch(`/api/v1${path}`, {
      method,
      ...(file
        ? { multipart: { ...(data as Record<string, string>), file } }
        : data === undefined
          ? {}
          : { data }),
      headers: {
        origin: new URL(test.info().project.use.baseURL ?? '').origin,
        ...(csrf ? { 'x-csrf-token': csrf } : {}),
        ...(method === 'GET' ? {} : await captchaHeader(this.page.request)),
      },
    });
  }
}

const category = async (someone: Someone, slug: string): Promise<string> => {
  const categories = await someone.api<CategoryInfo[]>('GET', '/categories');
  const found = categories.find((candidate) => candidate.slug === slug);
  if (!found) throw new Error(`There is no category ${slug}.`);
  return found.id;
};

/** The first step of the wizard: only a contact. */
export async function startProject(family: Someone): Promise<OwnerProject> {
  return family.api<OwnerProject>('POST', '/projects', {
    contact: {
      displayName: 'Porodica Primer',
      phone: '060 000 77 88',
      preferredHours: '',
      preferredMethods: ['PHONE_CALL'],
      publishPhone: true,
    },
  });
}

/** A complete project, sent for review. */
export async function submitProject(
  family: Someone,
  { title = 'Zamena crepa i prozora', urgent = false } = {},
): Promise<OwnerProject> {
  const { settlements } = await family.api<InitiativeInfo>('GET', '/initiative');
  const { id } = await startProject(family);
  await family.api('PUT', `/projects/${id}`, {
    title,
    settlementId: settlements[0]?.id,
    approximateLocation: 'blizu škole',
    description: 'Oštećen je krov nad spavaćim sobama, a popucala su i stakla na prozorima.',
    damageTypes: ['OTHER'],
    safetyAssessmentStatus: 'REPORTED_DONE',
  });
  await family.api(
    'POST',
    `/projects/${id}/images`,
    { kind: 'BEFORE' },
    { name: 'krov.jpg', mimeType: 'image/jpeg', buffer: readFileSync(photo('krov.jpg')) },
  );
  const tiles: RequirementInput = {
    type: 'MATERIAL',
    categoryId: await category(family, 'crep'),
    title: 'Crep',
    requiredQuantity: 100,
    unit: 'PIECE',
    condition: 'NEW_OR_REUSABLE',
    ...(urgent
      ? { priority: 'URGENT' as const, urgencyCriterion: 'EXPOSED_TO_WEATHER' as const }
      : { priority: 'NORMAL' as const }),
  };
  await family.api<OwnerRequirement>('POST', `/projects/${id}/requirements`, tiles);
  return family.api<OwnerProject>('POST', `/projects/${id}/transition`, {
    action: 'SUBMIT',
    publicationConsent: true,
  });
}

/** A family with a public project, and the administrator who approved it. */
export async function publishedProject(
  browser: Browser,
  options: Parameters<typeof submitProject>[1] = {},
): Promise<{ family: Someone; admin: Someone; project: OwnerProject }> {
  const family = await Someone.registered(browser, 'Jovana Primer');
  const admin = await Someone.signedIn(browser, ADMIN);
  const { id } = await submitProject(family, options);
  await admin.api('POST', `/admin/projects/${id}/moderate`, { action: 'APPROVE' });
  return { family, admin, project: await family.api('GET', `/projects/${id}/manage`) };
}
