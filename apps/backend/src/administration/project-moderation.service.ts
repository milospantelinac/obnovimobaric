import { Injectable } from '@nestjs/common';
import {
  ADMIN_TRANSITIONS,
  type AdminAction,
  availableAdminActions,
  looksLikeExactAddress,
  type ModerationAction,
  type ModerationStatus,
} from '@obnovimo/shared';
import type {
  DamageVerificationData,
  HideContentInput,
  ModerateProjectData,
  RedactProjectData,
  RedactRequirementData,
  UrgencyDecisionInput,
} from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import type { Prisma, ReconstructionProject } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ProjectAccessService, projectSearchText } from '../projects/project-access.service.js';
import { ProjectContactService } from '../projects/project-contact.service.js';
import { ProjectImagesService } from '../projects/project-images.service.js';
import { publicSlug } from '../projects/project-slug.js';
import { requirementSearchText } from '../requirements/requirements.service.js';
import { AuditService } from './audit.service.js';

interface Decision {
  action: ModerationAction;
  /** Shown to the owner. */
  reason?: string | null;
  /** Shown only to administrators. */
  internalNote?: string | null;
}

const RESULT: Record<
  AdminAction,
  { recorded: ModerationAction; moderationStatus: ModerationStatus }
> = {
  APPROVE: { recorded: 'APPROVED', moderationStatus: 'APPROVED' },
  REQUEST_CHANGES: { recorded: 'CHANGES_REQUESTED', moderationStatus: 'CHANGES_REQUESTED' },
  REJECT: { recorded: 'REJECTED', moderationStatus: 'REJECTED' },
  SUSPEND: { recorded: 'SUSPENDED', moderationStatus: 'SUSPENDED' },
  RESTORE: { recorded: 'RESTORED', moderationStatus: 'APPROVED' },
};

/**
 * Decisions of administrators. Each one changes the project, writes the moderation history that the
 * owner can read, adds an audit entry and, where the owner has to know, sends a message. All of it
 * happens in one transaction.
 *
 * There is deliberately nothing here that confirms a delivery, answers an offer or publishes a phone
 * number. Those belong to the family.
 */
@Injectable()
export class ProjectModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
    private readonly contacts: ProjectContactService,
    private readonly images: ProjectImagesService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async moderate(auth: AuthContext, projectId: string, input: ModerateProjectData): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lock(tx, projectId);
      const state = {
        status: project.status,
        suspended: project.moderationStatus === 'SUSPENDED',
      };
      if (!availableAdminActions(state).includes(input.action)) {
        throw AppError.conflict(
          'ACTION_NOT_AVAILABLE',
          'Stanje projekta je u međuvremenu promenjeno. Osvežite stranicu.',
        );
      }

      const target = ADMIN_TRANSITIONS[input.action].to;
      const status = target === 'PREVIOUS' ? (project.statusBeforeHidden ?? 'PUBLISHED') : target;
      const { recorded, moderationStatus } = RESULT[input.action];
      const now = new Date();
      const becomesPublic = target === 'PREVIOUS';
      const isFirstPublication = becomesPublic && project.publishedAt === null;

      await tx.reconstructionProject.update({
        where: { id: projectId },
        data: {
          status,
          moderationStatus,
          ...(becomesPublic
            ? {
                statusBeforeHidden: null,
                reviewedAt: now,
                lastActivityAt: now,
                publishedAt: project.publishedAt ?? now,
              }
            : {}),
          ...(input.action === 'SUSPEND' ? { statusBeforeHidden: project.status } : {}),
        },
      });
      if (isFirstPublication) {
        await tx.projectUpdate.create({ data: { projectId, type: 'PROJECT_PUBLISHED' } });
      }

      const reason = 'reason' in input ? input.reason : null;
      await this.record(tx, auth, project, {
        action: recorded,
        reason,
        internalNote: input.internalNote ?? null,
      });
      await this.notifyAboutDecision(tx, project, input.action, reason);
    });
  }

  /** "I have looked at what the owner changed and it is fine." */
  async markReviewed(auth: AuthContext, projectId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lock(tx, projectId);
      if (project.moderationStatus !== 'APPROVED') {
        throw AppError.conflict('NOT_PUBLISHED', 'Projekat nije objavljen.');
      }
      await tx.reconstructionProject.update({
        where: { id: projectId },
        data: { reviewedAt: new Date() },
      });
      await this.record(tx, auth, project, { action: 'REVIEWED_AFTER_CHANGE' });
    });
  }

  /** Takes private information out of public text. Administrators can't edit it for other reasons. */
  async redact(auth: AuthContext, projectId: string, data: RedactProjectData): Promise<void> {
    const { reason, ...changes } = data;
    const fields = Object.entries(changes).filter(([, value]) => value !== undefined);
    if (fields.length === 0) throw AppError.field('title', 'Ništa nije promenjeno.');
    if (changes.approximateLocation && looksLikeExactAddress(changes.approximateLocation)) {
      throw AppError.field('approximateLocation', 'Lokacija ne sme da sadrži kućni broj.');
    }

    await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lock(tx, projectId);
      const settlement = await tx.settlement.findUniqueOrThrow({
        where: { id: project.settlementId },
      });
      const update = Object.fromEntries(fields) as Partial<typeof changes>;
      const changed = await tx.reconstructionProject.update({
        where: { id: projectId },
        data: {
          ...update,
          // The address repeats the title. What was removed from one must not survive in the other.
          ...(update.title && project.publishedAt ? { slug: publicSlug(update.title) } : {}),
          searchText: projectSearchText({
            ...project,
            ...update,
            settlementName: settlement.name,
          }),
        },
      });
      await this.record(
        tx,
        auth,
        project,
        { action: 'CONTENT_REDACTED', reason },
        { fields: fields.map(([name]) => name) },
      );
      await this.notifyAboutChange(
        tx,
        changed,
        changed.slug === project.slug
          ? 'Uklonjeni su osetljivi podaci iz teksta'
          : 'Uklonjeni su osetljivi podaci iz naslova. Naslov je deo adrese, pa linkovi koje ste ranije delili više ne rade',
        reason,
      );
    });
  }

  async redactRequirement(
    auth: AuthContext,
    requirementId: string,
    { title, description = null, reason }: RedactRequirementData,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { project, requirement } = await this.lockRequirement(tx, requirementId);
      const { category, material, service } = requirement;
      await tx.requirement.update({
        where: { id: requirementId },
        data: {
          title,
          description,
          searchText: requirementSearchText(
            { ...material, ...service, title, description },
            category.name,
          ),
        },
      });
      // The timeline repeats the title, so the old one has to go from there, too.
      await tx.projectUpdate.updateMany({ where: { requirementId }, data: { title } });
      await this.record(
        tx,
        auth,
        project,
        { action: 'CONTENT_REDACTED', reason },
        { requirementId },
      );
      await this.notifyAboutChange(tx, project, 'Uklonjeni su osetljivi podaci iz teksta', reason);
    });
  }

  async removeContact(auth: AuthContext, projectId: string, reason: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lock(tx, projectId);
      await this.contacts.removePhone(tx, projectId);
      await this.record(tx, auth, project, { action: 'CONTACT_REMOVED', reason });
      await this.notifyAboutChange(tx, project, 'Uklonjen je javni broj telefona', reason);
    });
  }

  async setImageVisibility(
    auth: AuthContext,
    imageId: string,
    { hidden, reason }: HideContentInput,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const image = await tx.projectImage.findUnique({ where: { id: imageId } });
      if (!image) throw AppError.notFound('Fotografija ne postoji.');
      const project = await this.access.lock(tx, image.projectId);

      await tx.projectImage.update({
        where: { id: imageId },
        data: hidden
          ? { hiddenAt: new Date(), hiddenReason: reason ?? null, isCover: false }
          : { hiddenAt: null, hiddenReason: null },
      });
      await this.images.ensureCover(tx, project.id);
      await this.record(
        tx,
        auth,
        project,
        { action: hidden ? 'IMAGE_HIDDEN' : 'IMAGE_RESTORED', reason: reason ?? null },
        { imageId },
      );
      if (hidden) {
        await this.notifyAboutChange(tx, project, 'Jedna fotografija je sakrivena', reason ?? '');
      }
    });
  }

  async setUpdateVisibility(
    auth: AuthContext,
    updateId: string,
    { hidden, reason }: HideContentInput,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const update = await tx.projectUpdate.findUnique({ where: { id: updateId } });
      if (!update) throw AppError.notFound('Objava ne postoji.');
      const project = await this.access.lock(tx, update.projectId);

      await tx.projectUpdate.update({
        where: { id: updateId },
        data: { hiddenAt: hidden ? new Date() : null },
      });
      await this.record(
        tx,
        auth,
        project,
        { action: hidden ? 'UPDATE_HIDDEN' : 'UPDATE_RESTORED', reason: reason ?? null },
        { updateId },
      );
      if (hidden)
        await this.notifyAboutChange(tx, project, 'Jedna objava je sakrivena', reason ?? '');
    });
  }

  /**
   * "Urgent" is about one of the defined reasons, as the family described it. It is not an
   * assessment of the building.
   */
  async decideUrgency(
    auth: AuthContext,
    requirementId: string,
    { approve, reason }: UrgencyDecisionInput,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { project, requirement } = await this.lockRequirement(tx, requirementId);
      if (!requirement.urgencyCriterion) {
        throw AppError.conflict('NOT_REQUESTED', 'Za ovu potrebu nije tražena oznaka „hitno”.');
      }
      await tx.requirement.update({
        where: { id: requirementId },
        data: approve
          ? { urgencyStatus: 'APPROVED', priority: 'URGENT' }
          : { urgencyStatus: 'DECLINED', priority: 'HIGH' },
      });
      await this.access.refresh(tx, project);
      await this.record(
        tx,
        auth,
        project,
        { action: approve ? 'URGENCY_APPROVED' : 'URGENCY_DECLINED', reason: reason ?? null },
        { requirementId, criterion: requirement.urgencyCriterion },
      );
      if (!approve) {
        await this.notifyAboutChange(
          tx,
          project,
          `Oznaka „hitno” nije potvrđena za potrebu „${requirement.title}”`,
          reason ?? '',
        );
      }
    });
  }

  /** Records that somebody competent checked the damage. The platform itself never verifies it. */
  async setDamageVerification(
    auth: AuthContext,
    projectId: string,
    data: DamageVerificationData,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lock(tx, projectId);
      await tx.reconstructionProject.update({
        where: { id: projectId },
        data: data.verified
          ? {
              damageVerificationStatus: 'VERIFIED',
              damageVerificationSource: data.source,
              damageVerifiedAt: new Date(),
            }
          : {
              damageVerificationStatus: 'NOT_VERIFIED',
              damageVerificationSource: null,
              damageVerifiedAt: null,
            },
      });
      await this.record(tx, auth, project, {
        action: data.verified ? 'DAMAGE_VERIFIED' : 'DAMAGE_VERIFICATION_REMOVED',
        reason: data.verified ? data.source : data.reason,
        internalNote: data.internalNote ?? null,
      });
    });
  }

  private async lockRequirement(tx: Transaction, requirementId: string) {
    const found = await tx.requirement.findUnique({
      where: { id: requirementId },
      select: { projectId: true },
    });
    if (!found) throw AppError.notFound('Potreba ne postoji.');
    const project = await this.access.lock(tx, found.projectId);
    const requirement = await tx.requirement.findUniqueOrThrow({
      where: { id: requirementId },
      include: { category: true, material: true, service: true },
    });
    return { project, requirement };
  }

  private async record(
    tx: Transaction,
    auth: AuthContext,
    project: ReconstructionProject,
    decision: Decision,
    metadata: Prisma.InputJsonObject = {},
  ): Promise<void> {
    await tx.moderationRecord.create({
      data: {
        projectId: project.id,
        moderatorId: auth.userId,
        action: decision.action,
        reason: decision.reason ?? null,
        internalNote: decision.internalNote ?? null,
      },
    });
    await this.audit.record(
      tx,
      auth,
      `PROJECT_${decision.action}`,
      { type: 'Project', id: project.id },
      { statusBefore: project.status, ...metadata },
    );
  }

  private async notifyAboutDecision(
    tx: Transaction,
    project: ReconstructionProject,
    action: AdminAction,
    reason: string | null,
  ): Promise<void> {
    const owner = await this.recipient(tx, project);
    const { id: projectId, title, slug } = project;
    switch (action) {
      case 'APPROVE':
      case 'RESTORE':
        return this.notifications.enqueue(tx, 'PROJECT_APPROVED', owner, { title, slug });
      case 'REQUEST_CHANGES':
        return this.notifications.enqueue(tx, 'PROJECT_CHANGES_REQUESTED', owner, {
          title,
          projectId,
          reason: reason ?? '',
        });
      case 'REJECT':
        return this.notifications.enqueue(tx, 'PROJECT_REJECTED', owner, {
          title,
          projectId,
          reason: reason ?? '',
        });
      case 'SUSPEND':
        return this.notifications.enqueue(tx, 'PROJECT_SUSPENDED', owner, {
          title,
          projectId,
          reason: reason ?? '',
        });
    }
  }

  private async notifyAboutChange(
    tx: Transaction,
    project: ReconstructionProject,
    action: string,
    reason: string,
  ): Promise<void> {
    await this.notifications.enqueue(tx, 'PROJECT_MODERATED', await this.recipient(tx, project), {
      title: project.title,
      projectId: project.id,
      action,
      reason,
    });
  }

  private async recipient(tx: Transaction, project: ReconstructionProject) {
    const { id, email } = await tx.user.findUniqueOrThrow({
      where: { id: project.ownerId },
      select: { id: true, email: true },
    });
    return { userId: id, email };
  }
}
