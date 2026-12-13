import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { CONSENT_DOCUMENTS, type UserRole } from '@obnovimo/shared';
import {
  confirmContributionSchema,
  offerSchema,
  organizationSchema,
  projectContactSchema,
  projectDetailsSchema,
  projectUpdateSchema,
  providerSchema,
  requirementSchema,
} from '@obnovimo/shared/schemas';
import { AdministrationService } from '../administration/administration.service.js';
import { ProjectModerationService } from '../administration/project-moderation.service.js';
import { AppModule } from '../app.module.js';
import { PasswordService } from '../auth/password.service.js';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { ContributionsService } from '../contributions/contributions.service.js';
import { OffersService } from '../contributions/offers.service.js';
import { InitiativeService } from '../initiative/initiative.service.js';
import { OrganizationsService } from '../organizations/organizations.service.js';
import { ProjectImagesService } from '../projects/project-images.service.js';
import { ProjectUpdatesService } from '../projects/project-updates.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { ProvidersService } from '../providers/providers.service.js';
import { RequirementsService } from '../requirements/requirements.service.js';
import {
  DEMO_ORGANIZATIONS,
  DEMO_PASSWORD,
  DEMO_PROJECTS,
  DEMO_PROVIDERS,
  DEMO_USERS,
  type DemoEvent,
  type DemoImage,
  type DemoProject,
  type DemoUser,
} from './demo/data.js';
import { drawHouse } from './demo/illustrations.js';
import { demoVisits } from './demo/visits.js';
import { insertReferenceData } from './reference-data.js';

/**
 * Fills an empty development database with made-up families. Everything goes through the services of
 * the application, so the data obeys the same rules as data from real people.
 */

if (process.env.NODE_ENV === 'production') {
  console.error('Demo data must never get into production. Nothing was changed.');
  process.exit(1);
}
// This process must not send e-mails.
process.env.BACKGROUND_JOBS_ENABLED = 'false';

const DAY = 24 * 60 * 60 * 1000;
const RealDate = Date;
let shift = 0;

/** Lets things happen in the past: for the rest of this process, "now" is that many days ago. */
function travelTo(daysAgo: number): void {
  shift = daysAgo * DAY;
}
globalThis.Date = class extends RealDate {
  constructor(...args: [] | [string | number | Date]) {
    if (args.length === 0) super(RealDate.now() - shift);
    else super(...args);
  }
  static override now(): number {
    return RealDate.now() - shift;
  }
} as DateConstructor;

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
const prisma = app.get(PrismaService);
const projects = app.get(ProjectsService, { strict: false });
const requirements = app.get(RequirementsService, { strict: false });
const images = app.get(ProjectImagesService, { strict: false });
const updates = app.get(ProjectUpdatesService, { strict: false });
const offers = app.get(OffersService, { strict: false });
const contributions = app.get(ContributionsService, { strict: false });
const organizations = app.get(OrganizationsService, { strict: false });
const providers = app.get(ProvidersService, { strict: false });
const moderation = app.get(ProjectModerationService, { strict: false });
const administration = app.get(AdministrationService, { strict: false });

const people = new Map<DemoUser, AuthContext>();

function person(key: DemoUser): AuthContext {
  const auth = people.get(key);
  if (!auth) throw new Error(`Unknown demo user ${key}`);
  return auth;
}

/** Who can sign in and with which role. Roles of helpers follow from what they publish. */
async function createPeople(only?: DemoUser[]): Promise<void> {
  travelTo(only ? 10 : 70);
  const passwordHash = await app.get(PasswordService).hash(DEMO_PASSWORD);
  for (const [key, { email, name }] of Object.entries(DEMO_USERS)) {
    if (only && !only.includes(key as DemoUser)) continue;
    const roles: UserRole[] =
      key === 'admin'
        ? ['ADMIN']
        : key === 'donor'
          ? ['DONOR']
          : ['company', 'carrier'].includes(key)
            ? ['ORGANIZATION']
            : DEMO_PROVIDERS.some(({ owner }) => owner === key)
              ? ['PROVIDER']
              : ['FAMILY'];
    const user = await prisma.user.create({
      data: {
        email,
        displayName: name,
        passwordHash,
        roles,
        emailVerifiedAt: new Date(),
        consents: {
          create: (['TERMS_OF_USE', 'PRIVACY_POLICY'] as const).map((type) => ({
            type,
            version: CONSENT_DOCUMENTS[type].version,
          })),
        },
      },
    });
    people.set(key as DemoUser, {
      userId: user.id,
      sessionId: randomUUID(),
      roles,
      status: 'ACTIVE',
      emailVerified: true,
    });
  }
}

async function createOrganizations(): Promise<void> {
  for (const { owner, day, data, publish } of DEMO_ORGANIZATIONS) {
    travelTo(day);
    const { id } = await organizations.save(person(owner), organizationSchema.parse(data));
    if (publish) {
      await administration.reviewOrganization(person('admin'), id, { status: 'PUBLISHED' });
    }
  }
}

async function createProviders(admin: AuthContext): Promise<void> {
  for (const { owner, day, data, publish } of DEMO_PROVIDERS) {
    travelTo(day);
    const { id } = await providers.save(
      person(owner),
      providerSchema.parse({ ...data, publicConsent: true }),
    );
    if (publish) await administration.reviewProvider(admin, id, { status: 'PUBLISHED' });
  }
}

/** Demo data from before there were offers of help and statistics of visits gets them, too. */
async function completeOlderDemo(): Promise<void> {
  const isDemo = (await prisma.initiative.count({ where: { isDemo: true } })) > 0;
  const owners = DEMO_PROVIDERS.map(({ owner }) => owner);
  const exists = await prisma.user.count({
    where: { email: { in: owners.map((owner) => DEMO_USERS[owner].email) } },
  });
  const admin = await prisma.user.findUnique({ where: { email: DEMO_USERS.admin.email } });
  if (!isDemo || exists > 0 || !admin) return;

  await createPeople(owners);
  await createProviders({
    userId: admin.id,
    sessionId: randomUUID(),
    roles: admin.roles,
    status: admin.status,
    emailVerified: true,
  });
  travelTo(0);
  await prisma.visit.createMany({ data: demoVisits(Date.now()) });
  console.log('Added offers of help and visits to the existing demo data.');
}

async function addImages(owner: AuthContext, projectId: string, list: DemoImage[]): Promise<void> {
  const { images: existing } = await projects.getOwn(owner, projectId);
  for (const { house, crop, kind, alt, after } of list) {
    const drawing = await drawHouse(house, crop);
    const { id } = await images.upload(owner, projectId, drawing, { kind, alt });
    const before = after === undefined ? undefined : existing[after];
    if (before) {
      await images.update(owner, projectId, id, { kind, alt, beforeImageId: before.id });
    }
  }
}

async function createProject(project: DemoProject): Promise<void> {
  const owner = person(project.owner);
  const { settlements } = await app.get(InitiativeService, { strict: false }).current();
  const settlementId = settlements[0]?.id;
  const categories = await prisma.requirementCategory.findMany();

  travelTo(project.createdDay);
  const { id: projectId } = await projects.create(
    owner,
    projectContactSchema.parse({
      displayName: project.contact.displayName,
      phone: project.contact.phone,
      preferredHours: project.contact.hours,
      preferredMethods: project.contact.methods,
      publishPhone: project.contact.publish,
    }),
  );
  await projects.updateDetails(
    owner,
    projectId,
    projectDetailsSchema.parse({
      title: project.title,
      settlementId,
      approximateLocation: project.area,
      description: project.description,
      damageDescription: project.damageDescription,
      assistanceSummary: project.assistanceSummary,
      completedWorkSummary: project.completedWorkSummary,
      damageTypes: project.damageTypes,
      safetyAssessmentStatus: project.safety,
    }),
  );
  await addImages(owner, projectId, project.images);

  const needs = [
    ...project.materials.map((need) => ({ type: 'MATERIAL', ...need })),
    ...project.services.map((need) => ({ type: 'SERVICE', ...need })),
  ];
  for (const { category, ...need } of needs) {
    const categoryId = categories.find(({ slug }) => slug === category)?.id;
    if (!categoryId) throw new Error(`Unknown category ${category}`);
    await requirements.create(owner, projectId, requirementSchema.parse({ ...need, categoryId }));
  }

  // Events of one day need an order, too, so each one happens an hour after the previous one.
  const onThisDay = new Map<number, number>();
  for (const event of project.events) {
    const hour = (onThisDay.get(event.day) ?? -1) + 1;
    onThisDay.set(event.day, hour);
    travelTo(event.day + (8 - hour) / 24);
    await play(event, owner, projectId);
  }
}

async function play(event: DemoEvent, owner: AuthContext, projectId: string): Promise<void> {
  const admin = person('admin');
  const need = async (title: string) => {
    const { requirements: all } = await projects.getOwn(owner, projectId);
    const found = all.find((requirement) => requirement.title === title);
    if (!found) throw new Error(`Unknown need ${title}`);
    return found;
  };

  switch (event.type) {
    case 'submit':
      await projects.perform(owner, projectId, {
        action: 'SUBMIT',
        publicationConsent: true,
        showcaseConsent: true,
      });
      return;
    case 'approve':
      for (const title of event.urgent ?? []) {
        await moderation.decideUrgency(admin, (await need(title)).id, { approve: true });
      }
      await moderation.moderate(admin, projectId, { action: 'APPROVE' });
      return;
    case 'requestChanges':
      await moderation.moderate(admin, projectId, {
        action: 'REQUEST_CHANGES',
        reason: event.reason,
      });
      return;
    case 'start':
      await projects.perform(owner, projectId, { action: 'START' });
      return;
    case 'complete':
      await projects.perform(owner, projectId, { action: 'COMPLETE', showcaseConsent: true });
      return;
    case 'update':
      await updates.create(owner, projectId, projectUpdateSchema.parse(event));
      return;
    case 'photos':
      await addImages(owner, projectId, event.images);
      return;
    case 'deliver':
    case 'work':
      await contributions.confirm(
        owner,
        (await need(event.need)).id,
        confirmContributionSchema.parse({
          idempotencyKey: randomUUID(),
          donorLabel: event.from,
          ...(event.type === 'deliver'
            ? { type: 'MATERIAL', quantity: event.quantity }
            : {
                type: 'SERVICE',
                completedScope: event.scope,
                completesRequirement: event.completes,
              }),
        }),
      );
      return;
    case 'offer': {
      const { id: requirementId } = await need(event.need);
      const donor = event.as ? person(event.as) : null;
      await offers.create(
        donor,
        requirementId,
        offerSchema.parse({ ...event.offer, privacyConsent: true }),
      );
      const created = await prisma.assistanceOffer.findFirstOrThrow({
        where: { requirementId },
        orderBy: { createdAt: 'desc' },
      });
      if (event.answer) await offers.respond(owner, created.id, event.answer);
      if (event.delivered) {
        await contributions.confirm(
          owner,
          requirementId,
          confirmContributionSchema.parse({
            type: 'MATERIAL',
            quantity: event.delivered,
            offerId: created.id,
            idempotencyKey: randomUUID(),
          }),
        );
      }
      return;
    }
  }
}

async function seed(): Promise<void> {
  await insertReferenceData(prisma);
  if ((await prisma.user.count()) > 0) {
    console.log('The database already has accounts, so no demo data was added.');
    await completeOlderDemo();
    return;
  }

  // From this moment on, every page says that the data is made up.
  await prisma.initiative.updateMany({ data: { isDemo: true } });
  await createPeople();
  await createOrganizations();
  await createProviders(person('admin'));
  for (const project of DEMO_PROJECTS) await createProject(project);

  travelTo(1);
  const reported = await prisma.reconstructionProject.findFirstOrThrow({
    where: { title: 'Sanacija potkrovlja i tavanice' },
  });
  await prisma.abuseReport.create({
    data: {
      projectId: reported.id,
      reason: 'OTHER',
      description: 'Primer prijave: na broj telefona se niko ne javlja već tri dana.',
    },
  });

  // These messages are about things that "happened" weeks ago.
  await prisma.notification.deleteMany();
  travelTo(0);
  await prisma.visit.createMany({ data: demoVisits(Date.now()) });

  console.log(
    [
      `Demo data: ${DEMO_PROJECTS.length} projects, ${Object.keys(DEMO_USERS).length} accounts.`,
      'Accounts and their password are in apps/backend/src/cli/demo/data.ts.',
    ].join('\n'),
  );
}

try {
  await seed();
} catch (error) {
  console.error(error instanceof AppError ? [error.message, error.errors] : error);
  process.exitCode = 1;
} finally {
  await app.close();
}
