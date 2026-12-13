import { Injectable } from '@nestjs/common';
import type { PublicStatistics } from '@obnovimo/shared';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { ACTIVE_PROJECT, OUTSTANDING } from '../projects/project.includes.js';

const CACHE_MS = 60_000;

/**
 * Public figures. Each one is a count of rows at this moment; there is no field that anybody could
 * type a nicer number into.
 */
@Injectable()
export class StatisticsService {
  private cached: { value: PublicStatistics; expires: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async publicStatistics(): Promise<PublicStatistics> {
    if (this.cached && this.cached.expires > Date.now()) return this.cached.value;
    const value = await this.count();
    this.cached = { value, expires: Date.now() + CACHE_MS };
    return value;
  }

  async count(): Promise<PublicStatistics> {
    const activeOwner = { owner: { status: 'ACTIVE' as const } };
    const [
      activeProjects,
      completedProjects,
      activeMaterialRequirements,
      activeServiceRequirements,
      confirmedMaterialDonations,
    ] = await Promise.all([
      this.prisma.reconstructionProject.count({ where: ACTIVE_PROJECT }),
      // Counted even if the family didn't want the page to stay public: a number says nothing about
      // anybody.
      this.prisma.reconstructionProject.count({ where: { status: 'COMPLETED', ...activeOwner } }),
      this.prisma.requirement.count({
        where: { type: 'MATERIAL', ...OUTSTANDING, project: ACTIVE_PROJECT },
      }),
      this.prisma.requirement.count({
        where: { type: 'SERVICE', ...OUTSTANDING, project: ACTIVE_PROJECT },
      }),
      this.prisma.contribution.count({
        where: { status: 'CONFIRMED', requirement: { type: 'MATERIAL' }, project: activeOwner },
      }),
    ]);

    return {
      publishedProjects: activeProjects + completedProjects,
      activeMaterialRequirements,
      activeServiceRequirements,
      confirmedMaterialDonations,
      completedProjects,
    };
  }
}
