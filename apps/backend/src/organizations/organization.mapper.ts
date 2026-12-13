import {
  formatPhone,
  type OrganizationCard,
  type OwnOrganization,
  type PublicOrganization,
} from '@obnovimo/shared';
import type { Organization, Prisma } from '../generated/prisma/client.js';
import { PUBLIC_PROJECT } from '../projects/project.includes.js';
import { iso } from '../projects/project.mapper.js';

export const PUBLIC_ORGANIZATION = {
  status: 'PUBLISHED',
  owner: { status: 'ACTIVE' },
} satisfies Prisma.OrganizationWhereInput;

/** Help that the family confirmed, in a project that anybody can open. */
const RECOGNIZED = {
  status: 'CONFIRMED',
  project: PUBLIC_PROJECT,
} satisfies Prisma.ContributionWhereInput;

export const ORGANIZATION_DETAIL_INCLUDE = {
  contributions: {
    where: RECOGNIZED,
    orderBy: { confirmedAt: 'desc' },
    take: 50,
    select: {
      confirmedAt: true,
      requirement: { select: { title: true } },
      project: { select: { title: true, slug: true } },
    },
  },
} satisfies Prisma.OrganizationInclude;

type DetailRow = Prisma.OrganizationGetPayload<{ include: typeof ORGANIZATION_DETAIL_INCLUDE }>;

export function toPublicOrganization(row: DetailRow): PublicOrganization {
  return {
    slug: row.slug,
    name: row.name,
    hasLogo: row.logoKey !== null,
    website: row.website,
    businessActivity: row.businessActivity,
    description: row.description,
    assistanceTypes: row.assistanceTypes,
    contactPhone: row.contactPublic ? row.contactPhone : null,
    contactPhoneDisplay:
      row.contactPublic && row.contactPhone ? formatPhone(row.contactPhone) : null,
    contactEmail: row.contactPublic ? row.contactEmail : null,
    confirmedContributions: row.recognitionConsent
      ? row.contributions.map(({ confirmedAt, requirement, project }) => ({
          title: requirement.title,
          projectTitle: project.title,
          projectSlug: project.slug,
          confirmedAt: iso(confirmedAt),
        }))
      : [],
  };
}

export const ORGANIZATION_CARD_INCLUDE = {
  _count: { select: { contributions: { where: RECOGNIZED } } },
} satisfies Prisma.OrganizationInclude;

type CardRow = Prisma.OrganizationGetPayload<{ include: typeof ORGANIZATION_CARD_INCLUDE }>;

export function toOrganizationCard(row: CardRow): OrganizationCard {
  return {
    slug: row.slug,
    name: row.name,
    hasLogo: row.logoKey !== null,
    businessActivity: row.businessActivity,
    assistanceTypes: row.assistanceTypes,
    confirmedContributionCount: row._count.contributions,
  };
}

export function toOwnOrganization(row: Organization): OwnOrganization {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    hasLogo: row.logoKey !== null,
    website: row.website,
    businessActivity: row.businessActivity,
    description: row.description,
    assistanceTypes: row.assistanceTypes,
    contactPhone: row.contactPhone,
    contactEmail: row.contactEmail,
    contactPublic: row.contactPublic,
    recognitionConsent: row.recognitionConsent,
    status: row.status,
    reviewNote: row.reviewNote,
  };
}
