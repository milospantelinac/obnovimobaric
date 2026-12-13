import { REFERENCE_CATEGORIES } from '@obnovimo/shared';
import type { PrismaClient } from '../generated/prisma/client.js';

/**
 * What makes this instance "Barič". To serve another place, change this before the first start, or
 * change the rows in the database later. No other code knows the name.
 */
const INITIATIVE = {
  slug: 'obnovimo-baric',
  name: 'Obnovimo Barič',
  settlements: [{ slug: 'baric', name: 'Barič' }],
} as const;

export interface ReferenceDataResult {
  initiativeCreated: boolean;
  categoriesCreated: number;
}

/**
 * Rows without which the application can't work. Runs after every deployment, so it only adds what
 * is missing and never overwrites what administrators have changed.
 */
export async function insertReferenceData(prisma: PrismaClient): Promise<ReferenceDataResult> {
  return prisma.$transaction(async (tx) => {
    // Two containers may start at the same moment.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('reference-data', 0))`;

    const initiativeCreated = (await tx.initiative.count()) === 0;
    if (initiativeCreated) {
      await tx.initiative.create({
        data: {
          slug: INITIATIVE.slug,
          name: INITIATIVE.name,
          settlements: {
            create: INITIATIVE.settlements.map((settlement, index) => ({
              ...settlement,
              sortOrder: index,
            })),
          },
        },
      });
    }

    const { count: categoriesCreated } = await tx.requirementCategory.createMany({
      data: REFERENCE_CATEGORIES.map(({ defaultUnit, safetyNote, ...category }, index) => ({
        ...category,
        defaultUnit: defaultUnit ?? null,
        safetyNote: safetyNote ?? null,
        sortOrder: (index + 1) * 10,
      })),
      skipDuplicates: true,
    });
    return { initiativeCreated, categoriesCreated };
  });
}
