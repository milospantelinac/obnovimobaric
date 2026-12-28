import { Injectable } from '@nestjs/common';
import type {
  AdminOrganization,
  AdminOverview,
  AdminProvider,
  AdminReport,
  AdminStatistics,
  AdminUserRow,
  AdminWaitingOffers,
  Paginated,
} from '@obnovimo/shared';
import { REMINDER_DAYS } from '@obnovimo/shared';
import type {
  AdminOrganizationQuery,
  AdminProviderQuery,
  AdminReportQuery,
  AdminUserQuery,
  CategoryData,
  ModerateUserInput,
  ReviewOrganizationInput,
  UpdateReportInput,
} from '@obnovimo/shared/schemas';
import { SessionsService } from '../auth/sessions.service.js';
import { CategoriesService } from '../categories/categories.service.js';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { pageOf, toPage } from '../common/http/pagination.js';
import { searchWords } from '../common/http/search.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { toOwnOrganization } from '../organizations/organization.mapper.js';
import { ACTIVE_PROJECT } from '../projects/project.includes.js';
import { iso, toLocation } from '../projects/project.mapper.js';
import { PUBLIC_PROVIDER, toOwnProvider } from '../providers/provider.mapper.js';
import { WAITING_OFFER } from '../reminders/reminders.service.js';
import { StatisticsService } from '../statistics/statistics.service.js';
import { AdminProjectsService, REPORT_INCLUDE, toAdminReport } from './admin-projects.service.js';
import { AuditService } from './audit.service.js';

const DAY = 24 * 60 * 60 * 1000;

function waitingOffer() {
  return {
    ...WAITING_OFFER,
    createdAt: { lt: new Date(Date.now() - REMINDER_DAYS.waitingOffers * DAY) },
  } satisfies Prisma.AssistanceOfferWhereInput;
}

/** Accounts, organizations, categories, reports and figures. Projects have their own services. */
@Injectable()
export class AdministrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    private readonly categories: CategoriesService,
    private readonly statistics: StatisticsService,
    private readonly projects: AdminProjectsService,
  ) {}

  async overview(): Promise<AdminOverview> {
    const countProjects = (where: Prisma.ReconstructionProjectWhereInput) =>
      this.prisma.reconstructionProject.count({ where });
    const [
      pendingProjects,
      changedProjects,
      urgencyRequests,
      openReports,
      pendingOrganizations,
      pendingProviders,
      waitingOffers,
      failedNotifications,
    ] = await Promise.all([
      countProjects({ status: 'PENDING_REVIEW' }),
      countProjects(this.projects.flagFilter('changed')),
      countProjects(this.projects.flagFilter('urgency')),
      this.prisma.abuseReport.count({ where: { status: { in: ['OPEN', 'IN_REVIEW'] } } }),
      this.prisma.organization.count({ where: { status: 'PENDING_REVIEW' } }),
      this.prisma.helpProvider.count({ where: { status: 'PENDING_REVIEW' } }),
      this.prisma.assistanceOffer.count({ where: { ...waitingOffer(), project: ACTIVE_PROJECT } }),
      this.prisma.notification.count({ where: { status: 'FAILED' } }),
    ]);
    return {
      pendingProjects,
      changedProjects,
      urgencyRequests,
      openReports,
      pendingOrganizations,
      pendingProviders,
      waitingOffers,
      failedNotifications,
    };
  }

  async getStatistics(): Promise<AdminStatistics> {
    const recently = { gt: new Date(Date.now() - 30 * DAY) };
    const [
      publicFigures,
      byStatus,
      activeUsers,
      organizations,
      providers,
      offers,
      contributions,
      review,
    ] = await Promise.all([
      this.statistics.count(),
      this.prisma.reconstructionProject.groupBy({ by: ['status'], _count: true }),
      this.prisma.user.count({ where: { status: 'ACTIVE' } }),
      this.prisma.organization.count({ where: { status: 'PUBLISHED' } }),
      this.prisma.helpProvider.count({ where: PUBLIC_PROVIDER }),
      this.prisma.assistanceOffer.count({ where: { createdAt: recently } }),
      this.prisma.contribution.count({
        where: { status: 'CONFIRMED', confirmedAt: recently },
      }),
      this.prisma.$queryRaw<{ hours: number | null }[]>`
          SELECT percentile_cont(0.5) WITHIN GROUP (
            ORDER BY EXTRACT(EPOCH FROM ("publishedAt" - "submittedAt")) / 3600
          )::float8 AS hours
          FROM "ReconstructionProject"
          WHERE "publishedAt" IS NOT NULL AND "submittedAt" <= "publishedAt"`,
    ]);
    const hours = review[0]?.hours ?? null;
    return {
      ...publicFigures,
      projectsByStatus: Object.fromEntries(byStatus.map((row) => [row.status, row._count])),
      activeUsers,
      organizations,
      providers,
      offersLast30Days: offers,
      contributionsLast30Days: contributions,
      medianReviewHours: hours === null ? null : Math.round(hours * 10) / 10,
    };
  }

  /**
   * Families that haven't answered for some days, the longest wait first. An administrator can call
   * them, but doesn't learn who offered or what: that stays between the donor and the family.
   */
  async listWaitingOffers(): Promise<AdminWaitingOffers[]> {
    const projects = await this.prisma.reconstructionProject.findMany({
      where: { ...ACTIVE_PROJECT, offers: { some: waitingOffer() } },
      select: {
        id: true,
        slug: true,
        title: true,
        approximateLocation: true,
        settlement: { select: { name: true, slug: true } },
        owner: { select: { displayName: true, email: true } },
        contact: { select: { phone: true, isPublic: true } },
        offers: {
          where: waitingOffer(),
          orderBy: { createdAt: 'asc' },
          select: { createdAt: true, remindedAt: true },
        },
      },
    });
    return projects
      .flatMap(({ offers, owner, contact, ...project }) => {
        const [oldest] = offers;
        if (!oldest) return [];
        const reminded = offers.flatMap(({ remindedAt }) => remindedAt ?? []);
        return {
          project: {
            id: project.id,
            slug: project.slug,
            title: project.title,
            location: toLocation(project),
          },
          owner,
          publicPhone: contact?.isPublic ? contact.phone : null,
          offerCount: offers.length,
          oldestAt: iso(oldest.createdAt),
          remindedAt: iso(reminded.at(-1) ?? null),
        };
      })
      .sort((a, b) => a.oldestAt.localeCompare(b.oldestAt));
  }

  /* ------------------------------------------------------------------ users */

  async listUsers(query: AdminUserQuery): Promise<Paginated<AdminUserRow>> {
    const where: Prisma.UserWhereInput = {
      ...(query.role?.length ? { roles: { hasSome: query.role } } : {}),
      ...(query.status?.length ? { status: { in: query.status } } : {}),
      ...(query.q
        ? {
            OR: [
              { displayName: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        include: { _count: { select: { projects: true } } },
        ...pageOf(query),
      }),
    ]);
    return toPage(
      rows.map((user) => ({
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        roles: user.roles,
        status: user.status,
        emailVerified: user.emailVerifiedAt !== null,
        projectCount: user._count.projects,
        createdAt: iso(user.createdAt),
        lastLoginAt: iso(user.lastLoginAt),
        suspensionReason: user.suspensionReason,
      })),
      total,
      query,
    );
  }

  /** Suspending signs the person out everywhere and hides their projects, all at once. */
  async moderateUser(auth: AuthContext, userId: string, input: ModerateUserInput): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw AppError.notFound('Korisnik ne postoji.');
      if (user.roles.includes('ADMIN')) {
        throw AppError.forbidden('Administratorski nalozi se menjaju samo sa servera.');
      }

      if (input.action === 'SUSPEND') {
        await tx.user.update({
          where: { id: userId },
          data: { status: 'SUSPENDED', suspensionReason: input.reason },
        });
        await this.sessions.revokeAll(tx, userId, 'SUSPENDED');
      } else {
        await tx.user.update({
          where: { id: userId },
          data: {
            // A deletion that was requested before the suspension is still wanted.
            status: user.deletionScheduledFor ? 'DELETION_REQUESTED' : 'ACTIVE',
            suspensionReason: null,
          },
        });
      }
      await this.audit.record(
        tx,
        auth,
        input.action === 'SUSPEND' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
        { type: 'User', id: userId },
      );
    });
  }

  /* ---------------------------------------------------------- organizations */

  async listOrganizations(query: AdminOrganizationQuery): Promise<Paginated<AdminOrganization>> {
    const where: Prisma.OrganizationWhereInput = query.status?.length
      ? { status: { in: query.status } }
      : {};
    const [total, rows] = await Promise.all([
      this.prisma.organization.count({ where }),
      this.prisma.organization.findMany({
        where,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
        include: { owner: { select: { id: true, displayName: true, email: true } } },
        ...pageOf(query),
      }),
    ]);
    return toPage(
      rows.map((row) => ({
        ...toOwnOrganization(row),
        owner: row.owner,
        createdAt: iso(row.createdAt),
      })),
      total,
      query,
    );
  }

  async reviewOrganization(
    auth: AuthContext,
    organizationId: string,
    { status, reviewNote }: ReviewOrganizationInput,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.organization.updateMany({
        where: { id: organizationId },
        data: { status, reviewNote: reviewNote ?? null },
      });
      if (count === 0) throw AppError.notFound('Organizacija ne postoji.');
      await this.audit.record(tx, auth, `ORGANIZATION_${status}`, {
        type: 'Organization',
        id: organizationId,
      });
    });
  }

  /* -------------------------------------------------------------- providers */

  async listProviders(query: AdminProviderQuery): Promise<Paginated<AdminProvider>> {
    const where: Prisma.HelpProviderWhereInput = {
      ...(query.status?.length ? { status: { in: query.status } } : {}),
      AND: searchWords(query.q).map((word) => ({ searchText: { contains: word } })),
    };
    const [total, rows] = await Promise.all([
      this.prisma.helpProvider.count({ where }),
      this.prisma.helpProvider.findMany({
        where,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
        include: { owner: { select: { id: true, displayName: true, email: true } } },
        ...pageOf(query),
      }),
    ]);
    return toPage(
      rows.map((row) => ({
        ...toOwnProvider(row),
        owner: row.owner,
        createdAt: iso(row.createdAt),
      })),
      total,
      query,
    );
  }

  async reviewProvider(
    auth: AuthContext,
    providerId: string,
    { status, reviewNote }: ReviewOrganizationInput,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.helpProvider.updateMany({
        where: { id: providerId },
        data: { status, reviewNote: reviewNote ?? null },
      });
      if (count === 0) throw AppError.notFound('Ponuda ne postoji.');
      await this.audit.record(tx, auth, `PROVIDER_${status}`, {
        type: 'Provider',
        id: providerId,
      });
    });
  }

  /* ------------------------------------------------------------- categories */

  async createCategory(auth: AuthContext, data: CategoryData): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { id } = await this.categories.create(tx, data);
      await this.audit.record(
        tx,
        auth,
        'CATEGORY_CREATED',
        { type: 'Category', id },
        { name: data.name },
      );
    });
  }

  async updateCategory(auth: AuthContext, id: string, data: CategoryData): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.categories.update(tx, id, data);
      await this.audit.record(
        tx,
        auth,
        'CATEGORY_UPDATED',
        { type: 'Category', id },
        { name: data.name, isActive: data.isActive },
      );
    });
  }

  /* ---------------------------------------------------------------- reports */

  async listReports(query: AdminReportQuery): Promise<Paginated<AdminReport>> {
    const where: Prisma.AbuseReportWhereInput = query.status?.length
      ? { status: { in: query.status } }
      : {};
    const [total, rows] = await Promise.all([
      this.prisma.abuseReport.count({ where }),
      this.prisma.abuseReport.findMany({
        where,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
        include: REPORT_INCLUDE,
        ...pageOf(query),
      }),
    ]);
    return toPage(rows.map(toAdminReport), total, query);
  }

  async updateReport(
    auth: AuthContext,
    reportId: string,
    { status, resolution }: UpdateReportInput,
  ): Promise<void> {
    const isClosed = status === 'RESOLVED' || status === 'DISMISSED';
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.abuseReport.updateMany({
        where: { id: reportId },
        data: {
          status,
          resolution: resolution ?? null,
          handledById: auth.userId,
          handledAt: isClosed ? new Date() : null,
        },
      });
      if (count === 0) throw AppError.notFound('Prijava ne postoji.');
      await this.audit.record(tx, auth, `REPORT_${status}`, { type: 'Report', id: reportId });
    });
  }

  /* ------------------------------------------------------------------ e-mail */

  /** After an outage of the mail server. Returns how many messages will be tried again. */
  async retryFailedNotifications(auth: AuthContext): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.notification.updateMany({
        where: { status: 'FAILED' },
        data: { status: 'PENDING', attempts: 0, nextAttemptAt: new Date() },
      });
      if (count > 0) {
        await this.audit.record(
          tx,
          auth,
          'NOTIFICATIONS_RETRIED',
          { type: 'Notification' },
          { count },
        );
      }
      return count;
    });
  }
}
