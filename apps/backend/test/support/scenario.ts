import { randomUUID } from 'node:crypto';
import type {
  AdminProject,
  CategoryInfo,
  InitiativeInfo,
  OwnerImage,
  OwnerOffer,
  OwnerProject,
  OwnerRequirement,
  Paginated,
  SessionUser,
} from '@obnovimo/shared';
import type {
  MaterialRequirementInput,
  OfferInput,
  ProjectContactInput,
  ServiceRequirementInput,
} from '@obnovimo/shared/schemas';
import sharp from 'sharp';
import { hashPassword } from '../../src/auth/password.service.js';
import type { TestApp } from './app.js';
import type { Client } from './client.js';

export const PASSWORD = 'plavi most preko reke';
export const PHONE = '+38160000001';

export const CONTACT: ProjectContactInput = {
  displayName: 'Porodica Test',
  phone: '060 000 001',
  preferredHours: 'posle 16 časova',
  preferredMethods: ['PHONE_CALL', 'VIBER'],
  publishPhone: true,
};

export const DESCRIPTION =
  'Prozori su popucali, a deo krova je oštećen. Potrebna nam je pomoć da zatvorimo kuću pre zime.';

let imageNumber = 0;

/** A different picture each time, large enough to be accepted. */
export async function photograph(width = 900, height = 700): Promise<Buffer> {
  imageNumber += 1;
  const background = { r: (imageNumber * 37) % 256, g: (imageNumber * 91) % 256, b: 120 };
  return sharp({ create: { width, height, channels: 3, background } })
    .jpeg()
    .toBuffer();
}

/** Steps that many tests share, all of them through the API as real people would take them. */
export class Scenario {
  private categories: CategoryInfo[] | null = null;

  constructor(readonly app: TestApp) {}

  async signUp(
    accountType: 'FAMILY' | 'DONOR' | 'PROVIDER' | 'ORGANIZATION' = 'FAMILY',
    { verified = true } = {},
  ): Promise<{ client: Client; user: SessionUser }> {
    const client = this.app.client();
    const user = await client.post<SessionUser>('/auth/register', {
      accountType,
      displayName: 'Test Osoba',
      email: `${randomUUID()}@example.com`,
      password: PASSWORD,
      acceptTerms: true,
      acceptPrivacy: true,
    });
    if (verified) {
      const token = await this.app.tokenFor(user.email, '/potvrda-adrese');
      await client.post('/auth/verify-email', { token });
    }
    return { client, user };
  }

  /** The only account that can't be created through the API. */
  async admin(): Promise<{ client: Client; user: SessionUser }> {
    const email = `${randomUUID()}@example.com`;
    await this.app.prisma.user.create({
      data: {
        email,
        displayName: 'Test Administrator',
        roles: ['ADMIN'],
        emailVerifiedAt: new Date(),
        passwordHash: await hashPassword(PASSWORD, {
          memoryCost: 1024,
          timeCost: 2,
          parallelism: 1,
        }),
      },
    });
    const client = this.app.client();
    const user = await client.post<SessionUser>('/auth/login', { email, password: PASSWORD });
    return { client, user };
  }

  async category(slug: string): Promise<string> {
    this.categories ??= await this.app.client().get<CategoryInfo[]>('/categories');
    const category = this.categories.find((candidate) => candidate.slug === slug);
    if (!category) throw new Error(`No category ${slug}`);
    return category.id;
  }

  async details(overrides: Record<string, unknown> = {}) {
    const { settlements } = await this.app.client().get<InitiativeInfo>('/initiative');
    return {
      title: 'Obnova krova i prozora',
      settlementId: settlements[0]?.id,
      approximateLocation: 'kod škole',
      description: DESCRIPTION,
      damageTypes: ['OTHER'],
      safetyAssessmentStatus: 'REPORTED_DONE',
      ...overrides,
    };
  }

  async material(
    owner: Client,
    projectId: string,
    overrides: Partial<MaterialRequirementInput> & { category?: string } = {},
  ): Promise<OwnerRequirement> {
    const { category = 'pvc-stolarija', ...rest } = overrides;
    return owner.post<OwnerRequirement>(`/projects/${projectId}/requirements`, {
      type: 'MATERIAL',
      categoryId: await this.category(category),
      title: 'PVC prozori',
      requiredQuantity: 10,
      unit: 'PIECE',
      condition: 'NEW_OR_REUSABLE',
      priority: 'NORMAL',
      ...rest,
    });
  }

  async service(
    owner: Client,
    projectId: string,
    overrides: Partial<ServiceRequirementInput> & { category?: string } = {},
  ): Promise<OwnerRequirement> {
    const { category = 'montaza-prozora-i-vrata', ...rest } = overrides;
    return owner.post<OwnerRequirement>(`/projects/${projectId}/requirements`, {
      type: 'SERVICE',
      categoryId: await this.category(category),
      title: 'Ugradnja prozora',
      priority: 'NORMAL',
      ...rest,
    });
  }

  /** A project with everything that is needed before it can be submitted. */
  async draft(
    owner: Client,
    {
      contact = {},
      details = {},
      needs = true,
    }: {
      contact?: Partial<ProjectContactInput>;
      details?: Record<string, unknown>;
      needs?: boolean;
    } = {},
  ): Promise<OwnerProject> {
    const { id } = await owner.post<OwnerProject>('/projects', {
      contact: { ...CONTACT, ...contact },
    });
    await owner.put(`/projects/${id}`, await this.details(details));
    await owner.upload<OwnerImage>(`/projects/${id}/images`, await photograph());
    if (needs) {
      await this.material(owner, id);
      await this.service(owner, id);
    }
    return owner.get<OwnerProject>(`/projects/${id}/manage`);
  }

  async submit(owner: Client, projectId: string): Promise<OwnerProject> {
    return owner.post<OwnerProject>(`/projects/${projectId}/transition`, {
      action: 'SUBMIT',
      publicationConsent: true,
      showcaseConsent: true,
    });
  }

  async approve(admin: Client, projectId: string): Promise<AdminProject> {
    return admin.post<AdminProject>(`/admin/projects/${projectId}/moderate`, { action: 'APPROVE' });
  }

  /** A family with a public project. */
  async published(
    admin: Client,
    options: Parameters<Scenario['draft']>[1] = {},
  ): Promise<{
    owner: Client;
    user: SessionUser;
    project: OwnerProject;
    material: OwnerRequirement;
    service: OwnerRequirement;
  }> {
    const { client: owner, user } = await this.signUp();
    const { id } = await this.draft(owner, options);
    await this.submit(owner, id);
    await this.approve(admin, id);
    const project = await owner.get<OwnerProject>(`/projects/${id}/manage`);
    const find = (type: string) => project.requirements.find((need) => need.type === type);
    return {
      owner,
      user,
      project,
      material: find('MATERIAL')!,
      service: find('SERVICE')!,
    };
  }

  offer(overrides: Partial<OfferInput> = {}): OfferInput {
    return {
      donorName: 'Petar Donator',
      phone: `06400${String(Math.floor(Math.random() * 100_000)).padStart(5, '0')}`,
      quantity: 2,
      description: 'Imam dva nova prozora odgovarajućih dimenzija.',
      privacyConsent: true,
      ...overrides,
    };
  }

  async offers(owner: Client, projectId: string): Promise<OwnerOffer[]> {
    return (await owner.get<Paginated<OwnerOffer>>(`/projects/${projectId}/offers`)).items;
  }

  delivery(quantity: number, overrides: Record<string, unknown> = {}) {
    return { type: 'MATERIAL', quantity, idempotencyKey: randomUUID(), ...overrides };
  }

  work(completesRequirement: boolean, overrides: Record<string, unknown> = {}) {
    return {
      type: 'SERVICE',
      completedScope: 'Ugrađena četiri prozora',
      completesRequirement,
      idempotencyKey: randomUUID(),
      ...overrides,
    };
  }
}
