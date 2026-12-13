import { Injectable } from '@nestjs/common';
import type { Paginated, ProjectCard, ProjectDetail, SitemapEntry } from '@obnovimo/shared';
import type { ProjectListQuery, ProjectSort, PublishedWithin } from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import { pageOf, toPage } from '../common/http/pagination.js';
import { searchWords } from '../common/http/search.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  ACTIVE_PROJECT,
  ARRIVED,
  CARD_INCLUDE,
  DETAIL_INCLUDE,
  OUTSTANDING,
  PUBLIC_PROJECT,
} from './project.includes.js';
import { iso, toProjectCard, toProjectDetail } from './project.mapper.js';

const DAY = 24 * 60 * 60 * 1000;

const PUBLISHED_WITHIN_DAYS: Record<PublishedWithin, number> = { '7d': 7, '30d': 30, '90d': 90 };

/** The ID at the end keeps pages stable when two projects have the same date. */
const SORT: Record<ProjectSort, Prisma.ReconstructionProjectOrderByWithRelationInput[]> = {
  newest: [{ publishedAt: 'desc' }, { id: 'asc' }],
  oldest: [{ publishedAt: 'asc' }, { id: 'asc' }],
  // Among equally urgent projects, families that have waited longest come first.
  urgent: [{ priority: 'desc' }, { publishedAt: 'asc' }, { id: 'asc' }],
  updated: [{ lastActivityAt: 'desc' }, { id: 'asc' }],
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** What visitors can read. Nothing here knows who is asking. */
@Injectable()
export class ProjectDirectoryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ProjectListQuery): Promise<Paginated<ProjectCard>> {
    const where = directoryFilter(query);
    const [total, rows] = await Promise.all([
      this.prisma.reconstructionProject.count({ where }),
      this.prisma.reconstructionProject.findMany({
        where,
        orderBy: SORT[query.sort],
        include: CARD_INCLUDE,
        ...pageOf(query),
      }),
    ]);
    return toPage(rows.map(toProjectCard), total, query);
  }

  async get(idOrSlug: string): Promise<ProjectDetail> {
    const identity = UUID.test(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug };
    const row = await this.prisma.reconstructionProject.findFirst({
      where: { AND: [identity, PUBLIC_PROJECT] },
      include: DETAIL_INCLUDE,
    });
    if (row) return toProjectDetail(row);

    // "Gone" tells search engines to forget the page at once.
    const wasPublic = await this.prisma.reconstructionProject.count({
      where: { ...identity, publishedAt: { not: null } },
    });
    if (wasPublic > 0) throw AppError.gone('Ovaj projekat više nije javno dostupan.');
    throw AppError.notFound('Projekat ne postoji.');
  }

  async sitemap(): Promise<SitemapEntry[]> {
    const rows = await this.prisma.reconstructionProject.findMany({
      where: PUBLIC_PROJECT,
      orderBy: { publishedAt: 'desc' },
      select: { slug: true, lastActivityAt: true },
      take: 45_000,
    });
    return rows.map(({ slug, lastActivityAt }) => ({ slug, updatedAt: iso(lastActivityAt) }));
  }
}

function directoryFilter(query: ProjectListQuery): Prisma.ReconstructionProjectWhereInput {
  const conditions: Prisma.ReconstructionProjectWhereInput[] = [
    // Without a choice, the directory shows families that still need help.
    query.status?.length ? PUBLIC_PROJECT : ACTIVE_PROJECT,
  ];

  if (query.status?.length) conditions.push({ status: { in: query.status } });
  if (query.settlement?.length) conditions.push({ settlement: { slug: { in: query.settlement } } });
  if (query.published) {
    const since = new Date(Date.now() - PUBLISHED_WITHIN_DAYS[query.published] * DAY);
    conditions.push({ publishedAt: { gte: since } });
  }

  // All of these describe one and the same need. "Windows" and "urgent" must not match a project
  // that needs windows and, quite separately, an urgent electrician.
  if (query.type?.length || query.category?.length || query.priority?.length) {
    const need: Prisma.RequirementWhereInput = {
      category: {
        ...(query.type?.length ? { group: { in: query.type } } : {}),
        ...(query.category?.length ? { slug: { in: query.category } } : {}),
      },
      ...(query.priority?.length ? { priority: { in: query.priority } } : {}),
    };
    conditions.push({
      OR: [
        { status: { not: 'COMPLETED' }, requirements: { some: { ...need, ...OUTSTANDING } } },
        // A finished house needs nothing any more, but it can still be found by what it received.
        { status: 'COMPLETED', requirements: { some: { ...need, ...ARRIVED } } },
      ],
    });
  }

  for (const word of searchWords(query.q)) {
    conditions.push({
      OR: [
        { searchText: { contains: word } },
        {
          status: { not: 'COMPLETED' },
          requirements: { some: { searchText: { contains: word }, status: { not: 'CANCELLED' } } },
        },
        {
          status: 'COMPLETED',
          requirements: { some: { searchText: { contains: word }, ...ARRIVED } },
        },
      ],
    });
  }
  return { AND: conditions };
}
