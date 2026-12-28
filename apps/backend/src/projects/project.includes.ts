import { PAGE_SIZES } from '@obnovimo/shared';
import type { Prisma } from '../generated/prisma/client.js';

/** The definition of "public". Every public query uses this constant and nothing else. */
export const PUBLIC_PROJECT = {
  OR: [
    { status: { in: ['PUBLISHED', 'IN_PROGRESS'] } },
    // A finished project stays visible only if the family agreed to that.
    { status: 'COMPLETED', showcaseConsent: true },
  ],
  // Suspending an account hides its projects at once.
  owner: { status: 'ACTIVE' },
} satisfies Prisma.ReconstructionProjectWhereInput;

/** Public projects that still need help. */
export const ACTIVE_PROJECT = {
  status: { in: ['PUBLISHED', 'IN_PROGRESS'] },
  owner: { status: 'ACTIVE' },
} satisfies Prisma.ReconstructionProjectWhereInput;

export const OUTSTANDING = {
  status: { in: ['OPEN', 'PARTIALLY_FULFILLED'] },
} satisfies Prisma.RequirementWhereInput;

/** At least a part of it is there. The rest isn't shown on the page of a finished house. */
export const ARRIVED = {
  status: { in: ['PARTIALLY_FULFILLED', 'FULFILLED'] },
} satisfies Prisma.RequirementWhereInput;

export const REQUIREMENT_INCLUDE = {
  category: { select: { slug: true, name: true, group: true, safetyNote: true } },
  material: true,
  service: true,
  // Only amounts. Who offered is never a part of a public query.
  offers: {
    where: { status: { in: ['ACCEPTED', 'SCHEDULED'] } },
    select: {
      quantity: true,
      contributions: { where: { status: 'CONFIRMED' }, select: { quantity: true } },
    },
  },
} satisfies Prisma.RequirementInclude;

export type RequirementRow = Prisma.RequirementGetPayload<{ include: typeof REQUIREMENT_INCLUDE }>;

export const OWNER_REQUIREMENT_INCLUDE = {
  ...REQUIREMENT_INCLUDE,
  _count: {
    select: {
      offers: { where: { status: 'SUBMITTED' } },
      contributions: { where: { status: 'CONFIRMED' } },
    },
  },
} satisfies Prisma.RequirementInclude;

export type OwnerRequirementRow = Prisma.RequirementGetPayload<{
  include: typeof OWNER_REQUIREMENT_INCLUDE;
}>;

const IMAGE_ORDER = [
  { isCover: 'desc' },
  { sortOrder: 'asc' },
  { createdAt: 'asc' },
] satisfies Prisma.ProjectImageOrderByWithRelationInput[];

export const CARD_INCLUDE = {
  settlement: { select: { name: true, slug: true } },
  images: { where: { hiddenAt: null, isCover: true }, take: 1 },
  _count: { select: { images: { where: { hiddenAt: null } } } },
  requirements: {
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      type: true,
      title: true,
      status: true,
      priority: true,
      unit: true,
      requiredQuantity: true,
      confirmedQuantity: true,
      category: { select: { slug: true, name: true, group: true } },
    },
  },
} satisfies Prisma.ReconstructionProjectInclude;

export type CardRow = Prisma.ReconstructionProjectGetPayload<{ include: typeof CARD_INCLUDE }>;

export const UPDATE_INCLUDE = {
  requirement: { select: { unit: true } },
  contribution: {
    select: {
      quantity: true,
      organization: {
        select: {
          name: true,
          slug: true,
          status: true,
          recognitionConsent: true,
          owner: { select: { status: true } },
        },
      },
    },
  },
  images: { where: { hiddenAt: null }, orderBy: IMAGE_ORDER },
} satisfies Prisma.ProjectUpdateInclude;

export type UpdateRow = Prisma.ProjectUpdateGetPayload<{ include: typeof UPDATE_INCLUDE }>;

/** One page of `GET /projects/:id/updates`, so the site can continue with page 2. */
export const UPDATES_ON_PAGE = PAGE_SIZES.directory;

/** Deliberately without `phone`: a project response can't contain a number it was never given. */
export const DETAIL_INCLUDE = {
  settlement: { select: { name: true, slug: true } },
  contact: {
    select: { displayName: true, isPublic: true, preferredHours: true, preferredMethods: true },
  },
  images: { where: { hiddenAt: null }, orderBy: IMAGE_ORDER },
  requirements: {
    where: { status: { not: 'CANCELLED' } },
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    include: REQUIREMENT_INCLUDE,
  },
  updates: {
    where: { hiddenAt: null },
    orderBy: { createdAt: 'desc' },
    take: UPDATES_ON_PAGE,
    include: UPDATE_INCLUDE,
  },
} satisfies Prisma.ReconstructionProjectInclude;

export type DetailRow = Prisma.ReconstructionProjectGetPayload<{ include: typeof DETAIL_INCLUDE }>;

export const OWNER_INCLUDE = {
  settlement: { select: { name: true, slug: true } },
  contact: true,
  images: { orderBy: IMAGE_ORDER },
  requirements: {
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    include: OWNER_REQUIREMENT_INCLUDE,
  },
  moderationRecords: { orderBy: { createdAt: 'desc' }, take: 20 },
  consents: { where: { type: 'PUBLIC_PROJECT', withdrawnAt: null }, take: 1 },
  _count: { select: { offers: { where: { status: 'SUBMITTED' } } } },
} satisfies Prisma.ReconstructionProjectInclude;

export type OwnerRow = Prisma.ReconstructionProjectGetPayload<{ include: typeof OWNER_INCLUDE }>;
