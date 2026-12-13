import {
  type DonorOffer,
  formatPhone,
  type OwnerContribution,
  type OwnerOffer,
} from '@obnovimo/shared';
import type { Prisma } from '../generated/prisma/client.js';
import { iso } from '../projects/project.mapper.js';

const REQUIREMENT_REFERENCE = {
  select: { id: true, title: true, type: true, unit: true },
} as const;
const ORGANIZATION_REFERENCE = { select: { name: true, slug: true } } as const;

export const OWNER_OFFER_INCLUDE = {
  requirement: {
    select: {
      ...REQUIREMENT_REFERENCE.select,
      requiredQuantity: true,
      confirmedQuantity: true,
    },
  },
  organization: ORGANIZATION_REFERENCE,
} satisfies Prisma.AssistanceOfferInclude;

type OwnerOfferRow = Prisma.AssistanceOfferGetPayload<{ include: typeof OWNER_OFFER_INCLUDE }>;

export function toOwnerOffer(row: OwnerOfferRow): OwnerOffer {
  const { id, title, type, unit, requiredQuantity, confirmedQuantity } = row.requirement;
  return {
    id: row.id,
    requirement: { id, title, type, unit },
    remainingQuantity: requiredQuantity?.minus(confirmedQuantity).toNumber() ?? null,
    donorName: row.donorName,
    donorPhone: row.donorPhone,
    donorPhoneDisplay: row.donorPhone ? formatPhone(row.donorPhone) : null,
    donorEmail: row.donorEmail,
    organization: row.organization,
    quantity: row.quantity?.toNumber() ?? null,
    description: row.description,
    availability: row.availability,
    message: row.message,
    status: row.status,
    declineReason: row.declineReason,
    scheduledFor: row.scheduledFor,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export const DONOR_OFFER_INCLUDE = {
  requirement: REQUIREMENT_REFERENCE,
  project: {
    select: {
      slug: true,
      title: true,
      status: true,
      showcaseConsent: true,
      owner: { select: { status: true } },
    },
  },
  contributions: { where: { status: 'CONFIRMED' }, select: { quantity: true } },
} satisfies Prisma.AssistanceOfferInclude;

type DonorOfferRow = Prisma.AssistanceOfferGetPayload<{ include: typeof DONOR_OFFER_INCLUDE }>;

export function toDonorOffer(row: DonorOfferRow): DonorOffer {
  const { status, owner, showcaseConsent, slug, title } = row.project;
  const isPublic =
    owner.status === 'ACTIVE' &&
    (status === 'PUBLISHED' ||
      status === 'IN_PROGRESS' ||
      (status === 'COMPLETED' && showcaseConsent));
  const confirmed = row.contributions.filter(({ quantity }) => quantity !== null);

  return {
    id: row.id,
    requirement: row.requirement,
    // A link that leads nowhere is worse than none.
    project: { slug: isPublic ? slug : null, title },
    quantity: row.quantity?.toNumber() ?? null,
    description: row.description,
    status: row.status,
    declineReason: row.declineReason,
    scheduledFor: row.scheduledFor,
    confirmedQuantity:
      confirmed.length > 0
        ? confirmed.reduce((sum, { quantity }) => sum + (quantity?.toNumber() ?? 0), 0)
        : null,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export const CONTRIBUTION_INCLUDE = {
  requirement: REQUIREMENT_REFERENCE,
  organization: ORGANIZATION_REFERENCE,
} satisfies Prisma.ContributionInclude;

type ContributionRow = Prisma.ContributionGetPayload<{ include: typeof CONTRIBUTION_INCLUDE }>;

export function toOwnerContribution(row: ContributionRow): OwnerContribution {
  return {
    id: row.id,
    requirement: row.requirement,
    quantity: row.quantity?.toNumber() ?? null,
    completedScope: row.completedScope,
    completesRequirement: row.completesRequirement,
    status: row.status,
    donorLabel: row.donorLabel,
    note: row.note,
    offerId: row.offerId,
    organization: row.organization,
    confirmedAt: iso(row.confirmedAt),
    voidedAt: iso(row.voidedAt),
    voidReason: row.voidReason,
  };
}
