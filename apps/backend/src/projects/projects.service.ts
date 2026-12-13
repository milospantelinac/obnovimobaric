import { Injectable } from '@nestjs/common';
import {
  availableOwnerActions,
  CONSENT_DOCUMENTS,
  DEFAULT_PROJECT_TITLE,
  LIMITS,
  type OwnerAction,
  OWNER_TRANSITIONS,
  type OwnerProject,
  type OwnerProjectSummary,
  type SubmissionIssue,
} from '@obnovimo/shared';
import {
  type ProjectActionInput,
  type ProjectContactData,
  projectDetailsSchema,
  type ProjectDraftData,
} from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import type { Prisma, ReconstructionProject } from '../generated/prisma/client.js';
import { InitiativeService } from '../initiative/initiative.service.js';
import { StorageService } from '../media/storage.service.js';
import { OpenOffersService } from './open-offers.service.js';
import { ProjectAccessService, projectSearchText } from './project-access.service.js';
import { ProjectContactService } from './project-contact.service.js';
import { OWNER_INCLUDE, type OwnerRow } from './project.includes.js';
import { toOwnerProject, toOwnerSummary } from './project.mapper.js';
import { publicSlug, temporarySlug } from './project-slug.js';

const PUBLIC = ['PUBLISHED', 'IN_PROGRESS', 'COMPLETED'];

/** Everything an owner does with a project. The public side is in ProjectDirectoryService. */
@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
    private readonly contacts: ProjectContactService,
    private readonly openOffers: OpenOffersService,
    private readonly initiative: InitiativeService,
    private readonly storage: StorageService,
  ) {}

  async listOwn(auth: AuthContext): Promise<OwnerProjectSummary[]> {
    const rows = await this.prisma.reconstructionProject.findMany({
      where: { ownerId: auth.userId },
      orderBy: { createdAt: 'desc' },
      include: OWNER_INCLUDE,
    });
    return rows.map(toOwnerSummary);
  }

  async getOwn(auth: AuthContext, projectId: string): Promise<OwnerProject> {
    const row = await this.prisma.reconstructionProject.findFirst({
      where: { id: projectId, ownerId: auth.userId },
      include: OWNER_INCLUDE,
    });
    if (!row) throw AppError.notFound('Projekat ne postoji.');
    return toOwnerProject(row, submissionIssues(row, auth.emailVerified));
  }

  /** Step 1 of the wizard. From here on, everything the family enters is saved on the server. */
  async create(auth: AuthContext, contact: ProjectContactData): Promise<OwnerProject> {
    if (auth.roles.includes('ADMIN')) {
      throw AppError.forbidden('Administratorski nalog ne može da otvori projekat obnove.');
    }
    this.assertNotLeaving(auth);
    const initiative = await this.initiative.current();
    const settlement = initiative.settlements[0];
    if (!settlement) throw new Error('The initiative has no active settlement');

    const projectId = await this.prisma.$transaction(async (tx) => {
      // Serializes creation per owner, so that the limit can't be passed with parallel requests.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${auth.userId}::uuid FOR UPDATE`;
      const open = await tx.reconstructionProject.count({
        where: { ownerId: auth.userId, status: { not: 'ARCHIVED' } },
      });
      if (open >= LIMITS.projectsPerOwner) {
        throw AppError.conflict(
          'TOO_MANY_PROJECTS',
          `Možete imati najviše ${LIMITS.projectsPerOwner} projekata istovremeno.`,
        );
      }

      const project = await tx.reconstructionProject.create({
        data: {
          ownerId: auth.userId,
          initiativeId: initiative.id,
          settlementId: settlement.id,
          slug: temporarySlug(),
          title: DEFAULT_PROJECT_TITLE,
          searchText: projectSearchText({
            title: DEFAULT_PROJECT_TITLE,
            description: '',
            settlementName: settlement.name,
          }),
        },
      });
      await this.contacts.write(tx, auth.userId, project.id, contact);
      if (!auth.roles.includes('FAMILY')) {
        await tx.user.update({
          where: { id: auth.userId },
          data: { roles: { push: 'FAMILY' } },
        });
      }
      return project.id;
    });
    return this.getOwn(auth, projectId);
  }

  async updateDetails(
    auth: AuthContext,
    projectId: string,
    data: ProjectDraftData,
  ): Promise<OwnerProject> {
    const { settlements } = await this.initiative.current();
    const settlement = settlements.find(({ id }) => id === data.settlementId);
    if (!settlement) throw AppError.field('settlementId', 'Izaberite mesto sa liste.');

    await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lockOwnEditable(tx, auth, projectId);
      // A draft may be unfinished. Something people can already see may not.
      if (project.publishedAt) assertComplete(data);

      await tx.reconstructionProject.update({
        where: { id: projectId },
        data: {
          title: data.title,
          description: data.description,
          damageDescription: data.damageDescription ?? null,
          assistanceSummary: data.assistanceSummary ?? null,
          completedWorkSummary: data.completedWorkSummary ?? null,
          damageTypes: data.damageTypes,
          settlementId: data.settlementId,
          approximateLocation: data.approximateLocation ?? null,
          safetyAssessmentStatus: data.safetyAssessmentStatus,
          searchText: projectSearchText({ ...data, settlementName: settlement.name }),
        },
      });
      await this.access.refresh(tx, project, {
        content: true,
        activity: PUBLIC.includes(project.status),
      });
    });
    return this.getOwn(auth, projectId);
  }

  /** Moves the project through its lifecycle. The rules are in packages/shared/src/lifecycle.ts. */
  async perform(
    auth: AuthContext,
    projectId: string,
    input: ProjectActionInput,
  ): Promise<OwnerProject> {
    this.assertNotLeaving(auth);
    await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lockOwn(tx, auth, projectId);
      const state = {
        status: project.status,
        suspended: project.moderationStatus === 'SUSPENDED',
      };
      if (!availableOwnerActions(state).includes(input.action)) {
        throw AppError.conflict(
          'ACTION_NOT_AVAILABLE',
          'Ova radnja više nije moguća. Osvežite stranicu da vidite trenutno stanje projekta.',
        );
      }
      await this.transition(tx, auth, project, input);
    });
    return this.getOwn(auth, projectId);
  }

  private async transition(
    tx: Transaction,
    auth: AuthContext,
    project: ReconstructionProject,
    input: ProjectActionInput,
  ): Promise<void> {
    const now = new Date();
    const target = OWNER_TRANSITIONS[input.action].to;
    const status = target === 'PREVIOUS' ? (project.statusBeforeHidden ?? 'PUBLISHED') : target;

    const extra: Record<
      OwnerAction,
      () =>
        Prisma.ReconstructionProjectUpdateInput | Promise<Prisma.ReconstructionProjectUpdateInput>
    > = {
      SUBMIT: async () => {
        await this.assertSubmittable(tx, auth, project.id);
        await this.recordPublicationConsent(tx, auth, project, input);
        return {
          moderationStatus: 'PENDING',
          submittedAt: now,
          showcaseConsent: input.showcaseConsent ?? project.showcaseConsent,
          // The address is final once somebody may have saved it.
          ...(project.publishedAt ? {} : { slug: publicSlug(project.title) }),
        };
      },
      WITHDRAW: () => ({ moderationStatus: 'NOT_SUBMITTED' }),
      START: async () => {
        await this.announce(tx, project.id, 'WORK_STARTED');
        return { lastActivityAt: now };
      },
      COMPLETE: async () => {
        await this.announce(tx, project.id, 'PROJECT_COMPLETED');
        await this.openOffers.close(tx, project);
        const showcaseConsent = input.showcaseConsent ?? project.showcaseConsent;
        await this.recordShowcaseConsent(tx, auth, project, showcaseConsent);
        return { completedAt: now, lastActivityAt: now, showcaseConsent };
      },
      REOPEN: () => ({ completedAt: null, lastActivityAt: now }),
      UNPUBLISH: () => ({ statusBeforeHidden: project.status }),
      REPUBLISH: () => ({ statusBeforeHidden: null, lastActivityAt: now }),
      ARCHIVE: async () => {
        // Nobody needs the number any more, so it doesn't stay.
        await this.contacts.removePhone(tx, project.id);
        await this.openOffers.close(tx, project);
        return { archivedAt: now };
      },
    };

    await tx.reconstructionProject.update({
      where: { id: project.id },
      data: { status, ...(await extra[input.action]()) },
    });
  }

  /** Only a project that nobody else has seen can be deleted. Others are archived. */
  async deleteDraft(auth: AuthContext, projectId: string): Promise<void> {
    const keys = await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lockOwn(tx, auth, projectId);
      if (project.publishedAt || project.status === 'PENDING_REVIEW') {
        throw AppError.conflict(
          'CANNOT_DELETE',
          'Projekat koji je bio objavljen ili je na pregledu ne može da se obriše. Možete da ga sakrijete ili arhivirate.',
        );
      }
      const images = await tx.projectImage.findMany({
        where: { projectId },
        select: { storageKey: true },
      });
      await tx.reconstructionProject.delete({ where: { id: projectId } });
      return images.map((image) => image.storageKey);
    });
    await Promise.all(keys.map((key) => this.storage.remove(key)));
  }

  private async assertSubmittable(
    tx: Transaction,
    auth: AuthContext,
    projectId: string,
  ): Promise<void> {
    const row = await tx.reconstructionProject.findUniqueOrThrow({
      where: { id: projectId },
      include: OWNER_INCLUDE,
    });
    const issues = submissionIssues(row, auth.emailVerified);
    if (issues.length > 0) {
      throw new AppError(
        400,
        'PROJECT_INCOMPLETE',
        issues.length === 1 && issues[0]
          ? issues[0].message
          : 'Pre slanja treba dopuniti još nekoliko podataka.',
        issues.map(({ step, message }) => ({ path: step, message })),
      );
    }
  }

  private async recordPublicationConsent(
    tx: Transaction,
    auth: AuthContext,
    project: ReconstructionProject,
    input: ProjectActionInput,
  ): Promise<void> {
    if (!input.publicationConsent) {
      throw AppError.field(
        'publicationConsent',
        'Za objavljivanje je potrebna Vaša saglasnost da opis i fotografije budu javni.',
      );
    }
    const active = await tx.consentRecord.findFirst({
      where: { projectId: project.id, type: 'PUBLIC_PROJECT', withdrawnAt: null },
    });
    if (active?.version !== CONSENT_DOCUMENTS.PUBLIC_PROJECT.version) {
      await tx.consentRecord.create({
        data: {
          userId: auth.userId,
          projectId: project.id,
          type: 'PUBLIC_PROJECT',
          version: CONSENT_DOCUMENTS.PUBLIC_PROJECT.version,
        },
      });
    }
    await this.recordShowcaseConsent(
      tx,
      auth,
      project,
      input.showcaseConsent ?? project.showcaseConsent,
    );
  }

  private async recordShowcaseConsent(
    tx: Transaction,
    auth: AuthContext,
    project: ReconstructionProject,
    consent: boolean,
  ): Promise<void> {
    const where = { projectId: project.id, type: 'COMPLETED_SHOWCASE' as const, withdrawnAt: null };
    const active = await tx.consentRecord.count({ where });
    if (consent && active === 0) {
      await tx.consentRecord.create({
        data: {
          userId: auth.userId,
          projectId: project.id,
          type: 'COMPLETED_SHOWCASE',
          version: CONSENT_DOCUMENTS.COMPLETED_SHOWCASE.version,
        },
      });
    } else if (!consent && active > 0) {
      await tx.consentRecord.updateMany({ where, data: { withdrawnAt: new Date() } });
    }
  }

  private async announce(
    tx: Transaction,
    projectId: string,
    type: 'WORK_STARTED' | 'PROJECT_COMPLETED',
  ): Promise<void> {
    await tx.projectUpdate.create({ data: { projectId, type } });
  }

  private assertNotLeaving(auth: AuthContext): void {
    if (auth.status === 'DELETION_REQUESTED') {
      throw AppError.conflict(
        'DELETION_REQUESTED',
        'Zatražili ste brisanje naloga. Ako ste se predomislili, prvo otkažite brisanje u podešavanjima.',
      );
    }
  }
}

/** What still has to be done before the project can be reviewed, with the place where to do it. */
export function submissionIssues(row: OwnerRow, emailVerified: boolean): SubmissionIssue[] {
  const issues: SubmissionIssue[] = [];

  if (!row.contact?.displayName) {
    issues.push({
      step: 'contact',
      message: 'Unesite ime koje će videti ljudi koji žele da pomognu.',
    });
  }

  const details = projectDetailsSchema.safeParse(row);
  if (!details.success) {
    const fields = new Set(details.error.issues.map((issue) => String(issue.path[0])));
    const messages: Record<string, string> = {
      title: `Naslov projekta treba da ima najmanje ${LIMITS.title.min} znakova.`,
      description: `Opišite šta se dogodilo, u najmanje ${LIMITS.description.min} znakova.`,
      damageTypes: 'Izaberite vrstu štete.',
    };
    for (const field of fields) {
      issues.push({ step: 'damage', message: messages[field] ?? 'Dopunite podatke o šteti.' });
    }
  }

  const hasNeeds = row.requirements.some(({ status }) => status !== 'CANCELLED');
  if (!hasNeeds) {
    issues.push({
      step: 'materials',
      message:
        'Dodajte bar jedan potreban materijal ili uslugu, da bi ljudi znali kako da pomognu.',
    });
  }

  if (!emailVerified) {
    issues.push({
      step: 'account',
      message: 'Potvrdite adresu e-pošte. Link smo Vam poslali kada ste otvorili nalog.',
    });
  }
  return issues;
}

function assertComplete(data: ProjectDraftData): void {
  const result = projectDetailsSchema.safeParse(data);
  if (result.success) return;
  throw AppError.validation(
    result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
  );
}
