import { Injectable } from '@nestjs/common';
import type { InitiativeInfo } from '@obnovimo/shared';
import { PrismaService } from '../common/prisma/prisma.service.js';

const CACHE_MS = 60_000;

/** The initiative this instance serves, with its settlements. The only source of the word "Barič". */
@Injectable()
export class InitiativeService {
  private cached: { value: InitiativeInfo & { id: string }; expires: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async current(): Promise<InitiativeInfo & { id: string }> {
    if (this.cached && this.cached.expires > Date.now()) return this.cached.value;

    const initiative = await this.prisma.initiative.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
      include: {
        settlements: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        },
      },
    });
    if (!initiative) {
      throw new Error('No active initiative. Run the reference data command: npm run db:reference');
    }

    const value = {
      id: initiative.id,
      slug: initiative.slug,
      name: initiative.name,
      isDemo: initiative.isDemo,
      settlements: initiative.settlements.map(({ id, slug, name }) => ({ id, slug, name })),
    };
    this.cached = { value, expires: Date.now() + CACHE_MS };
    return value;
  }
}
