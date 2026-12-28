/**
 * Database rows to API responses. Each field is named explicitly, so a new column stays private until
 * somebody adds it here on purpose.
 */
import {
  type Arrangement,
  availableOwnerActions,
  type ImageKind,
  type OwnerImage,
  type OwnerProject,
  type OwnerProjectSummary,
  type OwnerProjectUpdate,
  type OwnerRequirement,
  type ProjectCard,
  type ProjectDetail,
  type ProjectLocation,
  projectProgress,
  type ProjectStatus,
  type PublicImage,
  type PublicProjectStatus,
  type PublicProjectUpdate,
  type PublicRequirement,
  type RequirementStatus,
  type SubmissionIssue,
  truncate,
} from '@obnovimo/shared';
import { Prisma, type ProjectImage } from '../generated/prisma/client.js';
import type {
  CardRow,
  DetailRow,
  OwnerRequirementRow,
  OwnerRow,
  RequirementRow,
  UpdateRow,
} from './project.includes.js';

const DEFAULT_ALT: Record<ImageKind, string> = {
  BEFORE: 'Fotografija štete na kući',
  PROGRESS: 'Fotografija radova na obnovi',
  AFTER: 'Fotografija posle obnove',
};

const CARD_NEEDS = 3;
const SUMMARY_LENGTH = 170;

export function iso(date: Date): string;
export function iso(date: Date | null): string | null;
export function iso(date: Date | null): string | null {
  return date?.toISOString() ?? null;
}

export function toLocation(project: {
  settlement: { name: string; slug: string };
  approximateLocation: string | null;
}): ProjectLocation {
  return {
    settlement: project.settlement.name,
    settlementSlug: project.settlement.slug,
    area: project.approximateLocation,
  };
}

export function toPublicImage(image: ProjectImage): PublicImage {
  return {
    id: image.id,
    kind: image.kind,
    alt: image.alt ?? DEFAULT_ALT[image.kind],
    caption: image.caption,
    width: image.width,
    height: image.height,
    isCover: image.isCover,
    beforeImageId: image.beforeImageId,
    requirementId: image.requirementId,
    createdAt: iso(image.createdAt),
  };
}

export function toOwnerImage(image: ProjectImage): OwnerImage {
  return {
    ...toPublicImage(image),
    // The owner edits the stored text, not our replacement for an empty one.
    alt: image.alt ?? '',
    sortOrder: image.sortOrder,
    hiddenReason: image.hiddenAt ? (image.hiddenReason ?? 'Fotografija je uklonjena.') : null,
  };
}

function isOutstanding({ status }: { status: RequirementStatus }): boolean {
  return status === 'OPEN' || status === 'PARTIALLY_FULFILLED';
}

/** What is still missing comes first, most pressing at the top. Then everything that is settled. */
function outstandingFirst<Row extends { status: RequirementStatus }>(rows: Row[]): Row[] {
  return [...rows.filter(isOutstanding), ...rows.filter((row) => !isOutstanding(row))];
}

/**
 * Once a family says that the house is finished, it needs nothing any more. Visitors then read only
 * about what has arrived. The rest stays stored, in case the project is opened again.
 */
function visibleNeeds<Row extends { status: RequirementStatus }>(
  project: { status: ProjectStatus },
  rows: Row[],
): Row[] {
  if (project.status !== 'COMPLETED') return rows;
  return rows.filter(({ status }) => status === 'FULFILLED' || status === 'PARTIALLY_FULFILLED');
}

function quantities(row: Pick<RequirementRow, 'requiredQuantity' | 'confirmedQuantity'>) {
  return {
    requiredQuantity: row.requiredQuantity?.toNumber() ?? null,
    confirmedQuantity: row.confirmedQuantity.toNumber(),
    remainingQuantity: row.requiredQuantity?.minus(row.confirmedQuantity).toNumber() ?? null,
  };
}

/**
 * Whether somebody has already agreed to bring what is missing: the family accepted an offer, or said
 * so itself. Visitors then choose something else, so that two people don't bring the same thing.
 */
function arrangementOf(
  row: Pick<
    RequirementRow,
    'type' | 'status' | 'requiredQuantity' | 'confirmedQuantity' | 'arrangedAt' | 'offers'
  >,
): { arrangement: Arrangement; arrangedQuantity: number | null } {
  const result = (arrangement: Arrangement, arrangedQuantity: number | null = null) => ({
    arrangement,
    arrangedQuantity,
  });
  if (!isOutstanding(row)) return result('NONE');
  if (row.arrangedAt) return result('FULL');
  if (row.offers.length === 0) return result('NONE');
  if (!row.requiredQuantity) return result('FULL');

  // Whoever promised ten and has brought four still owes six.
  const promised = row.offers.reduce((sum, { quantity, contributions }) => {
    if (!quantity) return sum;
    const brought = contributions.reduce(
      (total, contribution) => total.plus(contribution.quantity ?? 0),
      new Prisma.Decimal(0),
    );
    return sum.plus(Prisma.Decimal.max(quantity.minus(brought), 0));
  }, new Prisma.Decimal(0));
  if (promised.gte(row.requiredQuantity.minus(row.confirmedQuantity))) return result('FULL');
  // An offer without an amount covers something, but nobody knows how much.
  const isKnown = row.offers.every(({ quantity }) => quantity !== null);
  return result('PARTIAL', isKnown && promised.gt(0) ? promised.toNumber() : null);
}

export function toPublicRequirement(row: RequirementRow): PublicRequirement {
  return {
    id: row.id,
    type: row.type,
    category: { slug: row.category.slug, name: row.category.name, group: row.category.group },
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    unit: row.unit,
    ...quantities(row),
    ...arrangementOf(row),
    material: row.material
      ? {
          dimensions: row.material.dimensions,
          specifications: row.material.specifications,
          condition: row.material.condition,
        }
      : null,
    service: row.service
      ? {
          estimatedScope: row.service.estimatedScope,
          estimatedDuration: row.service.estimatedDuration,
          workersNeeded: row.service.workersNeeded,
          requiredQualifications: row.service.requiredQualifications,
          safetyRestrictions: row.service.safetyRestrictions,
        }
      : null,
    safetyNote: row.category.safetyNote,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toOwnerRequirement(row: OwnerRequirementRow): OwnerRequirement {
  return {
    ...toPublicRequirement(row),
    categoryId: row.categoryId,
    urgencyStatus: row.urgencyStatus,
    urgencyCriterion: row.urgencyCriterion,
    markedArranged: row.arrangedAt !== null,
    openOffers: row._count.offers,
    contributionCount: row._count.contributions,
  };
}

export function toPublicUpdate(row: UpdateRow): PublicProjectUpdate {
  const organization = row.contribution?.organization;
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    quantity: row.contribution?.quantity?.toNumber() ?? null,
    unit: row.requirement?.unit ?? null,
    recognizedDonor:
      organization?.recognitionConsent &&
      organization.status === 'PUBLISHED' &&
      organization.owner.status === 'ACTIVE'
        ? { name: organization.name, slug: organization.slug }
        : null,
    images: row.images.map(toPublicImage),
    createdAt: iso(row.createdAt),
  };
}

export function toOwnerUpdate(row: UpdateRow): OwnerProjectUpdate {
  return { ...toPublicUpdate(row), isHidden: row.hiddenAt !== null };
}

export function toProjectCard(row: CardRow): ProjectCard {
  const needs = visibleNeeds(row, row.requirements);
  const outstanding = row.status === 'COMPLETED' ? [] : needs.filter(isOutstanding);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: truncate(row.description, SUMMARY_LENGTH),
    location: toLocation(row),
    status: row.status as PublicProjectStatus,
    priority: row.priority,
    publishedAt: iso(row.publishedAt ?? row.createdAt),
    lastActivityAt: iso(row.lastActivityAt),
    completedAt: iso(row.completedAt),
    cover: row.images[0] ? toPublicImage(row.images[0]) : null,
    photoCount: row._count.images,
    progress: projectProgress(needs),
    topNeeds: outstanding.slice(0, CARD_NEEDS).map((requirement) => ({
      id: requirement.id,
      type: requirement.type,
      category: requirement.category,
      title: requirement.title,
      priority: requirement.priority,
      unit: requirement.unit,
      remainingQuantity: quantities(requirement).remainingQuantity,
    })),
    outstandingCategories: [...new Set(outstanding.map(({ category }) => category.slug))],
    outstandingCount: outstanding.length,
  };
}

export function toProjectDetail(row: DetailRow): ProjectDetail {
  const isActive = row.status === 'PUBLISHED' || row.status === 'IN_PROGRESS';
  const needs = visibleNeeds(row, row.requirements);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    damageDescription: row.damageDescription,
    assistanceSummary: row.assistanceSummary,
    completedWorkSummary: row.completedWorkSummary,
    damageTypes: row.damageTypes,
    location: toLocation(row),
    status: row.status as PublicProjectStatus,
    priority: row.priority,
    safetyAssessmentStatus: row.safetyAssessmentStatus,
    reviewedAt: iso(row.reviewedAt),
    damageVerification: {
      status: row.damageVerificationStatus,
      verifiedAt: iso(row.damageVerifiedAt),
      source: row.damageVerificationSource,
    },
    publishedAt: iso(row.publishedAt ?? row.createdAt),
    lastActivityAt: iso(row.lastActivityAt),
    completedAt: iso(row.completedAt),
    cover: row.images[0]?.isCover ? toPublicImage(row.images[0]) : null,
    progress: projectProgress(needs),
    outstandingCount: isActive ? needs.filter(isOutstanding).length : 0,
    // Once the house is finished, nobody needs to know whom to call.
    contact: {
      hasPublicPhone: isActive && (row.contact?.isPublic ?? false),
      displayName: isActive ? (row.contact?.displayName ?? null) : null,
      preferredHours: isActive ? (row.contact?.preferredHours ?? null) : null,
      preferredMethods: isActive ? (row.contact?.preferredMethods ?? []) : [],
    },
    images: row.images.map(toPublicImage),
    requirements: outstandingFirst(needs).map(toPublicRequirement),
    updates: row.updates.map(toPublicUpdate),
  };
}

export function toOwnerSummary(row: OwnerRow): OwnerProjectSummary {
  const cover = row.images.find((image) => image.isCover) ?? row.images[0];
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    status: row.status,
    suspended: row.moderationStatus === 'SUSPENDED',
    cover: cover ? toOwnerImage(cover) : null,
    progress: projectProgress(row.requirements),
    openOffers: row._count.offers,
    lastActivityAt: iso(row.lastActivityAt),
    createdAt: iso(row.createdAt),
    publishedAt: iso(row.publishedAt),
  };
}

export function toOwnerProject(row: OwnerRow, submissionIssues: SubmissionIssue[]): OwnerProject {
  const summary = toOwnerSummary(row);
  return {
    ...summary,
    description: row.description,
    damageDescription: row.damageDescription,
    assistanceSummary: row.assistanceSummary,
    completedWorkSummary: row.completedWorkSummary,
    damageTypes: row.damageTypes,
    settlementId: row.settlementId,
    approximateLocation: row.approximateLocation,
    location: toLocation(row),
    safetyAssessmentStatus: row.safetyAssessmentStatus,
    moderationStatus: row.moderationStatus,
    damageVerificationStatus: row.damageVerificationStatus,
    showcaseConsent: row.showcaseConsent,
    publicationConsent: row.consents.length > 0,
    contact: {
      displayName: row.contact?.displayName ?? '',
      phone: row.contact?.phone ?? null,
      isPublic: row.contact?.isPublic ?? false,
      consentedAt: iso(row.contact?.consentedAt ?? null),
      preferredHours: row.contact?.preferredHours ?? null,
      preferredMethods: row.contact?.preferredMethods ?? [],
    },
    images: row.images.map(toOwnerImage),
    requirements: outstandingFirst(row.requirements).map(toOwnerRequirement),
    moderation: row.moderationRecords.map((record) => ({
      id: record.id,
      action: record.action,
      reason: record.reason,
      createdAt: iso(record.createdAt),
    })),
    availableActions: availableOwnerActions({ status: row.status, suspended: summary.suspended }),
    submissionIssues,
    completedAt: iso(row.completedAt),
  };
}
