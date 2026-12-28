import { Injectable } from '@nestjs/common';
import {
  type PersonalDataExport,
  RETENTION_DAYS,
  type SessionUser,
  type UserProfile,
} from '@obnovimo/shared';
import type { updateProfileSchema, z } from '@obnovimo/shared/schemas';
import { AuthService } from '../auth/auth.service.js';
import { SessionsService } from '../auth/sessions.service.js';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import {
  CONTRIBUTION_INCLUDE,
  DONOR_OFFER_INCLUDE,
  toDonorOffer,
  toOwnerContribution,
} from '../contributions/contribution.mapper.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { toOwnOrganization } from '../organizations/organization.mapper.js';
import { toOwnProvider } from '../providers/provider.mapper.js';
import { ProjectContactService } from '../projects/project-contact.service.js';
import { OWNER_INCLUDE } from '../projects/project.includes.js';
import { toOwnerProject } from '../projects/project.mapper.js';
import { toSessionUser, toUserProfile, USER_PROFILE_INCLUDE } from './user.mapper.js';

const DAY = 24 * 60 * 60 * 1000;

type ProfileData = z.output<typeof updateProfileSchema>;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly contacts: ProjectContactService,
    private readonly notifications: NotificationsService,
  ) {}

  async getProfile(auth: AuthContext): Promise<UserProfile> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: auth.userId },
      include: USER_PROFILE_INCLUDE,
    });
    return toUserProfile(user);
  }

  async updateProfile(auth: AuthContext, data: ProfileData): Promise<UserProfile> {
    const contact = { phone: data.phone ?? null, contactHours: data.contactHours ?? null };
    const user = await this.prisma.user.update({
      where: { id: auth.userId },
      data: {
        displayName: data.displayName,
        familyProfile: { upsert: { create: contact, update: contact } },
      },
      include: USER_PROFILE_INCLUDE,
    });
    return toUserProfile(user);
  }

  async setReminders(auth: AuthContext, enabled: boolean): Promise<UserProfile> {
    const user = await this.prisma.user.update({
      where: { id: auth.userId },
      data: { remindersEnabled: enabled },
      include: USER_PROFILE_INCLUDE,
    });
    return toUserProfile(user);
  }

  async exportData(auth: AuthContext): Promise<PersonalDataExport> {
    const [account, projects, contributions, offers, organization, provider] = await Promise.all([
      this.getProfile(auth),
      this.prisma.reconstructionProject.findMany({
        where: { ownerId: auth.userId },
        orderBy: { createdAt: 'asc' },
        include: OWNER_INCLUDE,
      }),
      this.prisma.contribution.findMany({
        where: { project: { ownerId: auth.userId } },
        orderBy: { confirmedAt: 'asc' },
        include: CONTRIBUTION_INCLUDE,
      }),
      this.prisma.assistanceOffer.findMany({
        where: { donorUserId: auth.userId },
        orderBy: { createdAt: 'asc' },
        include: DONOR_OFFER_INCLUDE,
      }),
      this.prisma.organization.findUnique({ where: { ownerId: auth.userId } }),
      this.prisma.helpProvider.findUnique({ where: { ownerId: auth.userId } }),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      account,
      projects: projects.map((project) => toOwnerProject(project, [])),
      receivedContributions: contributions.map(toOwnerContribution),
      sentOffers: offers.map(toDonorOffer),
      organization: organization ? toOwnOrganization(organization) : null,
      provider: provider ? toOwnProvider(provider) : null,
    };
  }

  /**
   * Takes everything off the public site at once and erases it after a few days, in case somebody
   * else did this or the person changes their mind.
   */
  async requestDeletion(auth: AuthContext, password: string): Promise<SessionUser> {
    if (auth.roles.includes('ADMIN')) {
      throw AppError.forbidden('Administratorski nalog ne može da se obriše sa sajta.');
    }
    const user = await this.auth.requirePassword(auth.userId, password);
    if (user.status === 'DELETION_REQUESTED') return toSessionUser(user);

    const deletionScheduledFor = new Date(Date.now() + RETENTION_DAYS.leavingAccounts * DAY);
    const updated = await this.prisma.$transaction(async (tx) => {
      const projects = await tx.reconstructionProject.findMany({
        where: { ownerId: user.id },
        select: { id: true },
      });
      for (const { id } of projects) await this.contacts.removePhone(tx, id);
      // Whoever stays after all decides anew whether the number goes back on the list.
      await tx.helpProvider.updateMany({
        where: { ownerId: user.id },
        data: { isActive: false },
      });

      await this.sessions.revokeAll(tx, user.id, 'DELETION_REQUESTED', auth.sessionId);
      await this.notifications.enqueue(
        tx,
        'ACCOUNT_DELETION_REQUESTED',
        { email: user.email, userId: user.id },
        { deletionDate: deletionScheduledFor.toISOString() },
      );
      // Projects and the organization disappear with this: both are public only while their owner's
      // account is active.
      return tx.user.update({
        where: { id: user.id },
        data: { status: 'DELETION_REQUESTED', deletionScheduledFor },
      });
    });
    return toSessionUser(updated);
  }

  /** Projects become visible again. Phone numbers don't: that consent has to be given anew. */
  async cancelDeletion(auth: AuthContext): Promise<SessionUser> {
    const { count } = await this.prisma.user.updateMany({
      where: { id: auth.userId, status: 'DELETION_REQUESTED' },
      data: { status: 'ACTIVE', deletionScheduledFor: null },
    });
    if (count === 0) {
      throw AppError.conflict('NOT_REQUESTED', 'Brisanje naloga nije zatraženo.');
    }
    return toSessionUser(await this.prisma.user.findUniqueOrThrow({ where: { id: auth.userId } }));
  }
}
