import { Injectable } from '@nestjs/common';
import {
  type AdminCategory,
  type CategoryInfo,
  type RequirementType,
  slugify,
} from '@obnovimo/shared';
import type { CategoryData } from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import type { RequirementCategory } from '../generated/prisma/client.js';
import { requirementSearchText } from '../requirements/requirements.service.js';

const ORDER = [{ type: 'asc' as const }, { sortOrder: 'asc' as const }, { name: 'asc' as const }];

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(types?: RequirementType[]): Promise<CategoryInfo[]> {
    const rows = await this.prisma.requirementCategory.findMany({
      where: { isActive: true, ...(types?.length ? { type: { in: types } } : {}) },
      orderBy: ORDER,
    });
    return rows.map(toCategoryInfo);
  }

  async listAll(): Promise<AdminCategory[]> {
    const rows = await this.prisma.requirementCategory.findMany({
      orderBy: ORDER,
      include: { _count: { select: { requirements: true } } },
    });
    return rows.map((row) => ({
      ...toCategoryInfo(row),
      isActive: row.isActive,
      sortOrder: row.sortOrder,
      requirementCount: row._count.requirements,
    }));
  }

  async create(tx: Transaction, data: CategoryData): Promise<RequirementCategory> {
    const slug = slugify(data.name);
    if (!slug || (await tx.requirementCategory.count({ where: { slug } })) > 0) {
      throw AppError.field('name', 'Kategorija sa ovim nazivom već postoji.');
    }
    return tx.requirementCategory.create({ data: { slug, ...fields(data), type: data.type } });
  }

  /** The slug stays the same, because people have saved and shared links with it. */
  async update(tx: Transaction, id: string, data: CategoryData): Promise<RequirementCategory> {
    const current = await tx.requirementCategory.findUnique({ where: { id } });
    if (!current) throw AppError.notFound('Kategorija ne postoji.');
    if (current.type !== data.type) {
      throw AppError.field('type', 'Vrsta postojeće kategorije ne može da se promeni.');
    }
    const updated = await tx.requirementCategory.update({ where: { id }, data: fields(data) });
    if (updated.name !== current.name) await this.renewSearchText(tx, updated);
    return updated;
  }

  /** Needs can be found by the name of their category, which has just changed. */
  private async renewSearchText(tx: Transaction, category: RequirementCategory): Promise<void> {
    const requirements = await tx.requirement.findMany({
      where: { categoryId: category.id },
      include: { material: true, service: true },
    });
    for (const { material, service, ...requirement } of requirements) {
      await tx.requirement.update({
        where: { id: requirement.id },
        data: {
          searchText: requirementSearchText(
            { ...requirement, ...material, ...service },
            category.name,
          ),
        },
      });
    }
  }
}

function fields(data: CategoryData) {
  return {
    name: data.name,
    group: data.group,
    defaultUnit: data.type === 'MATERIAL' ? (data.defaultUnit ?? null) : null,
    safetyNote: data.safetyNote ?? null,
    sortOrder: data.sortOrder,
    isActive: data.isActive,
  };
}

function toCategoryInfo(row: RequirementCategory): CategoryInfo {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    type: row.type,
    group: row.group,
    defaultUnit: row.defaultUnit,
    safetyNote: row.safetyNote,
  };
}
