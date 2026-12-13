import { Injectable } from '@nestjs/common';
import {
  type AdminProject,
  type AdminProjectRow,
  type AdminReport,
  type AdminVerification,
  availableAdminActions,
  type Paginated,
} from '@obnovimo/shared';
import type { AdminProjectQuery, PageQuery } from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import { pageOf, toPage } from '../common/http/pagination.js';
import { searchWords } from '../common/http/search.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import type { Prisma, ReconstructionProject } from '../generated/prisma/client.js';
import { OWNER_INCLUDE, UPDATE_INCLUDE } from '../projects/project.includes.js';
import { iso, toLocation, toOwnerProject, toOwnerUpdate } from '../projects/project.mapper.js';

const OPEN_REPORT = {
  status: { in: ['OPEN', 'IN_REVIEW'] },
} satisfies Prisma.AbuseReportWhereInput;

export const REPORT_INCLUDE = {
  project: { select: { id: true, slug: true, title: true } },
  organization: { select: { slug: true, name: true } },
  provider: { select: { id: true, name: true } },
  handledBy: { select: { displayName: true } },
} satisfies Prisma.AbuseReportInclude;

type ReportRow = Prisma.AbuseReportGetPayload<{ include: typeof REPORT_INCLUDE }>;

export function toAdminReport(row: ReportRow): AdminReport {
  return {
    id: row.id,
    reason: row.reason,
    description: row.description,
    status: row.status,
    reporterContact: row.reporterContact,
    resolution: row.resolution,
    project: row.project,
    organization: row.organization,
    provider: row.provider,
    handledBy: row.handledBy?.displayName ?? null,
    createdAt: iso(row.createdAt),
    handledAt: iso(row.handledAt),
  };
}

/** What administrators see. Offers and the phone numbers of donors are not part of it. */
@Injectable()
export class AdminProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AdminProjectQuery): Promise<Paginated<AdminProjectRow>> {
    const where = this.filter(query);
    const isQueue = query.status?.length === 1 && query.status[0] === 'PENDING_REVIEW';
    const [total, rows] = await Promise.all([
      this.prisma.reconstructionProject.count({ where }),
      this.prisma.reconstructionProject.findMany({
        where,
        // The queue is served in the order of arrival; everything else shows the newest first.
        orderBy: isQueue
          ? [{ submittedAt: 'asc' }, { id: 'asc' }]
          : [{ createdAt: 'desc' }, { id: 'asc' }],
        include: {
          settlement: { select: { name: true, slug: true } },
          owner: { select: { id: true, displayName: true, emailVerifiedAt: true } },
          _count: {
            select: {
              requirements: { where: { urgencyStatus: 'REQUESTED', status: { not: 'CANCELLED' } } },
              reports: { where: OPEN_REPORT },
            },
          },
        },
        ...pageOf(query),
      }),
    ]);

    return toPage(
      rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        status: row.status,
        suspended: row.moderationStatus === 'SUSPENDED',
        changedAfterReview: isChangedAfterReview(row),
        urgencyRequests: row._count.requirements,
        openReports: row._count.reports,
        owner: {
          id: row.owner.id,
          displayName: row.owner.displayName,
          emailVerified: row.owner.emailVerifiedAt !== null,
        },
        location: toLocation(row),
        submittedAt: iso(row.submittedAt),
        createdAt: iso(row.createdAt),
      })),
      total,
      query,
    );
  }

  async get(projectId: string): Promise<AdminProject> {
    const row = await this.prisma.reconstructionProject.findUnique({
      where: { id: projectId },
      include: {
        ...OWNER_INCLUDE,
        owner: true,
        updates: { orderBy: { createdAt: 'desc' }, take: 100, include: UPDATE_INCLUDE },
        reports: { orderBy: { createdAt: 'desc' }, include: REPORT_INCLUDE },
        moderationRecords: {
          orderBy: { createdAt: 'desc' },
          include: { moderator: { select: { displayName: true } } },
        },
      },
    });
    if (!row) throw AppError.notFound('Projekat ne postoji.');

    const {
      availableActions: _own,
      submissionIssues: _issues,
      ...shared
    } = toOwnerProject(row, []);
    return {
      ...shared,
      owner: {
        id: row.owner.id,
        displayName: row.owner.displayName,
        email: row.owner.email,
        emailVerified: row.owner.emailVerifiedAt !== null,
        status: row.owner.status,
      },
      availableActions: availableAdminActions({ status: row.status, suspended: shared.suspended }),
      moderation: row.moderationRecords.map((record) => ({
        id: record.id,
        action: record.action,
        reason: record.reason,
        internalNote: record.internalNote,
        moderator: record.moderator?.displayName ?? 'Obrisan nalog',
        createdAt: iso(record.createdAt),
      })),
      updates: row.updates.map(toOwnerUpdate),
      reports: row.reports.map(toAdminReport),
      changedAfterReview: isChangedAfterReview(row),
      submittedAt: iso(row.submittedAt),
      damageVerifiedAt: iso(row.damageVerifiedAt),
      damageVerificationSource: row.damageVerificationSource,
    };
  }

  async listVerifications(query: PageQuery): Promise<Paginated<AdminVerification>> {
    const where = {
      action: { in: ['DAMAGE_VERIFIED', 'DAMAGE_VERIFICATION_REMOVED'] },
    } satisfies Prisma.ModerationRecordWhereInput;
    const [total, rows] = await Promise.all([
      this.prisma.moderationRecord.count({ where }),
      this.prisma.moderationRecord.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        include: {
          moderator: { select: { displayName: true } },
          project: { select: { id: true, slug: true, title: true } },
        },
        ...pageOf(query),
      }),
    ]);
    return toPage(
      rows.map((row) => ({
        id: row.id,
        action: row.action,
        reason: row.reason,
        internalNote: row.internalNote,
        moderator: row.moderator?.displayName ?? 'Obrisan nalog',
        project: row.project,
        createdAt: iso(row.createdAt),
      })),
      total,
      query,
    );
  }

  /** Shared with the overview, so that a queue and its number always agree. */
  flagFilter(flag: AdminProjectQuery['flag']): Prisma.ReconstructionProjectWhereInput {
    switch (flag) {
      case 'changed':
        return {
          status: { in: ['PUBLISHED', 'IN_PROGRESS', 'COMPLETED'] },
          contentChangedAt: { gt: this.prisma.reconstructionProject.fields.reviewedAt },
        };
      case 'urgency':
        return {
          status: { in: ['PUBLISHED', 'IN_PROGRESS', 'PENDING_REVIEW'] },
          requirements: { some: { urgencyStatus: 'REQUESTED', status: { not: 'CANCELLED' } } },
        };
      case 'reported':
        return { reports: { some: OPEN_REPORT } };
      case undefined:
        return {};
    }
  }

  private filter(query: AdminProjectQuery): Prisma.ReconstructionProjectWhereInput {
    const words = searchWords(query.q);
    return {
      AND: [
        query.status?.length ? { status: { in: query.status } } : {},
        this.flagFilter(query.flag),
        words.length > 0 && query.q
          ? {
              OR: [
                { AND: words.map((word) => ({ searchText: { contains: word } })) },
                { owner: { displayName: { contains: query.q, mode: 'insensitive' } } },
                { owner: { email: { contains: query.q, mode: 'insensitive' } } },
              ],
            }
          : {},
      ],
    };
  }
}

function isChangedAfterReview(
  project: Pick<ReconstructionProject, 'contentChangedAt' | 'reviewedAt' | 'status'>,
): boolean {
  return (
    ['PUBLISHED', 'IN_PROGRESS', 'COMPLETED'].includes(project.status) &&
    project.contentChangedAt !== null &&
    project.reviewedAt !== null &&
    project.contentChangedAt > project.reviewedAt
  );
}
