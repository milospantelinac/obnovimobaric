import { Injectable } from '@nestjs/common';
import type {
  CategorySummary,
  DirectoryRequirement,
  MeasurementUnit,
  Paginated,
  RequirementType,
} from '@obnovimo/shared';
import type { DirectoryQuery } from '@obnovimo/shared/schemas';
import { pageOf, toPage } from '../common/http/pagination.js';
import { searchWords } from '../common/http/search.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { ACTIVE_PROJECT, OUTSTANDING, REQUIREMENT_INCLUDE } from '../projects/project.includes.js';
import { toLocation, toPublicRequirement } from '../projects/project.mapper.js';

const DIRECTORY_INCLUDE = {
  ...REQUIREMENT_INCLUDE,
  project: {
    select: {
      slug: true,
      title: true,
      approximateLocation: true,
      settlement: { select: { name: true, slug: true } },
      contact: { select: { isPublic: true } },
    },
  },
} satisfies Prisma.RequirementInclude;

type DirectoryRow = Prisma.RequirementGetPayload<{ include: typeof DIRECTORY_INCLUDE }>;

function toDirectoryRequirement(row: DirectoryRow): DirectoryRequirement {
  return {
    ...toPublicRequirement(row),
    project: {
      slug: row.project.slug,
      title: row.project.title,
      location: toLocation(row.project),
      hasPublicPhone: row.project.contact?.isPublic ?? false,
    },
  };
}

/** Everything that is still needed, across all families. */
@Injectable()
export class RequirementDirectoryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    type: RequirementType,
    query: DirectoryQuery,
  ): Promise<Paginated<DirectoryRequirement>> {
    const where = await this.filter(type, query);
    const [total, rows] = await Promise.all([
      this.prisma.requirement.count({ where }),
      this.prisma.requirement.findMany({
        where,
        // The most pressing first, and among those the ones that have waited longest.
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
        include: DIRECTORY_INCLUDE,
        ...pageOf(query),
      }),
    ]);

    return toPage(rows.map(toDirectoryRequirement), total, query);
  }

  /** The whole list on one page, for companies that prepare a larger donation. */
  async listAll(): Promise<DirectoryRequirement[]> {
    const rows = await this.prisma.requirement.findMany({
      where: { ...OUTSTANDING, project: ACTIVE_PROJECT },
      orderBy: [
        { type: 'asc' },
        { category: { sortOrder: 'asc' } },
        { category: { name: 'asc' } },
        { project: { publishedAt: 'asc' } },
        { createdAt: 'asc' },
        { id: 'asc' },
      ],
      include: DIRECTORY_INCLUDE,
    });
    return rows.map(toDirectoryRequirement);
  }

  /**
   * Totals per category. Pieces and square metres are never added together: each unit has its own
   * total, so "18 pieces and 40 m²" stays exactly that.
   */
  async summarize(type: RequirementType): Promise<CategorySummary[]> {
    const groups = await this.prisma.requirement.groupBy({
      by: ['categoryId', 'projectId', 'unit', 'priority'],
      where: { type, ...OUTSTANDING, project: ACTIVE_PROJECT },
      _sum: { requiredQuantity: true, confirmedQuantity: true },
      _count: true,
    });
    if (groups.length === 0) return [];

    const categories = await this.prisma.requirementCategory.findMany({
      where: { id: { in: [...new Set(groups.map(({ categoryId }) => categoryId))] } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return categories.map(({ id, slug, name, group }) => {
      const own = groups.filter(({ categoryId }) => categoryId === id);
      const totals = new Map<MeasurementUnit, Prisma.Decimal>();
      for (const { unit, _sum: sum } of own) {
        if (!unit) continue;
        const outstanding = new Prisma.Decimal(sum.requiredQuantity ?? 0).minus(
          sum.confirmedQuantity ?? 0,
        );
        totals.set(unit, (totals.get(unit) ?? new Prisma.Decimal(0)).plus(outstanding));
      }
      const count = (rows: typeof own) => rows.reduce((total, row) => total + row._count, 0);
      return {
        category: { slug, name, group },
        quantities: [...totals].map(([unit, outstanding]) => ({
          unit,
          outstanding: outstanding.toNumber(),
        })),
        projectCount: new Set(own.map(({ projectId }) => projectId)).size,
        requirementCount: count(own),
        urgentCount: count(own.filter(({ priority }) => priority === 'URGENT')),
      };
    });
  }

  private async filter(
    type: RequirementType,
    query: DirectoryQuery,
  ): Promise<Prisma.RequirementWhereInput> {
    const conditions: Prisma.RequirementWhereInput[] = [
      { type, ...OUTSTANDING, project: ACTIVE_PROJECT },
    ];
    if (query.category?.length) conditions.push({ category: { slug: { in: query.category } } });
    if (query.group?.length) conditions.push({ category: { group: { in: query.group } } });
    if (query.priority?.length) conditions.push({ priority: { in: query.priority } });
    if (query.settlement?.length) {
      conditions.push({ project: { settlement: { slug: { in: query.settlement } } } });
    }
    if (query.condition?.length) {
      conditions.push({ material: { condition: { in: query.condition } } });
    }
    if (query.minQuantity !== undefined || query.maxQuantity !== undefined) {
      conditions.push({
        id: { in: await this.withRemaining(query.minQuantity, query.maxQuantity) },
      });
    }
    for (const word of searchWords(query.q)) conditions.push({ searchText: { contains: word } });
    return { AND: conditions };
  }

  /** What is missing is a difference of two columns, which Prisma can't compare. */
  private async withRemaining(min = 0, max = Number.MAX_SAFE_INTEGER): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Requirement"
      WHERE status IN ('OPEN', 'PARTIALLY_FULFILLED')
        AND "requiredQuantity" - "confirmedQuantity" BETWEEN ${min}::numeric AND ${max}::numeric`;
    return rows.map(({ id }) => id);
  }
}
