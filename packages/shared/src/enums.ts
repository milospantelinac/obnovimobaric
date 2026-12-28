/**
 * Values shared by the database, the API and the user interface.
 * Every list here matches a Prisma enum; `apps/backend/test/unit/enums.spec.ts` keeps them in step.
 */

export const USER_ROLES = ['FAMILY', 'DONOR', 'ORGANIZATION', 'PROVIDER', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Roles a person can pick when registering. Administrators are created from the command line. */
export const ACCOUNT_TYPES = ['FAMILY', 'DONOR', 'PROVIDER', 'ORGANIZATION'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** There is no "deleted": when an account is erased, its row is gone. */
export const USER_STATUSES = ['ACTIVE', 'SUSPENDED', 'DELETION_REQUESTED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PROJECT_STATUSES = [
  'DRAFT',
  'PENDING_REVIEW',
  'CHANGES_REQUESTED',
  'PUBLISHED',
  'IN_PROGRESS',
  'COMPLETED',
  'UNPUBLISHED',
  'REJECTED',
  'ARCHIVED',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** The only statuses in which a project is visible to visitors. */
export const PUBLIC_PROJECT_STATUSES = ['PUBLISHED', 'IN_PROGRESS', 'COMPLETED'] as const;
export type PublicProjectStatus = (typeof PUBLIC_PROJECT_STATUSES)[number];

/** Public projects that still need help. */
export const ACTIVE_PROJECT_STATUSES = ['PUBLISHED', 'IN_PROGRESS'] as const;

export const MODERATION_STATUSES = [
  'NOT_SUBMITTED',
  'PENDING',
  'APPROVED',
  'CHANGES_REQUESTED',
  'REJECTED',
  'SUSPENDED',
] as const;
export type ModerationStatus = (typeof MODERATION_STATUSES)[number];

export const DAMAGE_VERIFICATION_STATUSES = ['NOT_VERIFIED', 'VERIFIED'] as const;
export type DamageVerificationStatus = (typeof DAMAGE_VERIFICATION_STATUSES)[number];

export const SAFETY_ASSESSMENT_STATUSES = [
  'REQUIRED',
  'UNSURE',
  'REPORTED_DONE',
  'REPORTED_NOT_NEEDED',
] as const;
export type SafetyAssessmentStatus = (typeof SAFETY_ASSESSMENT_STATUSES)[number];

export const DAMAGE_TYPES = [
  'EXPLOSION',
  'FIRE',
  'FLOOD',
  'STORM',
  'EARTHQUAKE',
  'LANDSLIDE',
  'INDUSTRIAL_ACCIDENT',
  'OTHER',
] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];

export const REQUIREMENT_TYPES = ['MATERIAL', 'SERVICE'] as const;
export type RequirementType = (typeof REQUIREMENT_TYPES)[number];

export const REQUIREMENT_STATUSES = [
  'OPEN',
  'PARTIALLY_FULFILLED',
  'FULFILLED',
  'CANCELLED',
] as const;
export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];

export const OUTSTANDING_REQUIREMENT_STATUSES = ['OPEN', 'PARTIALLY_FULFILLED'] as const;

/** Ordered from the least to the most pressing; the database enum uses the same order. */
export const PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
export type Priority = (typeof PRIORITIES)[number];

/** The defined reasons for which a need may be called urgent. */
export const URGENCY_CRITERIA = [
  'EXPOSED_TO_WEATHER',
  'CANNOT_BE_SECURED',
  'NO_HEATING_POWER_OR_WATER',
  'FAMILY_DISPLACED',
] as const;
export type UrgencyCriterion = (typeof URGENCY_CRITERIA)[number];

export const URGENCY_STATUSES = ['NOT_REQUESTED', 'REQUESTED', 'APPROVED', 'DECLINED'] as const;
export type UrgencyStatus = (typeof URGENCY_STATUSES)[number];

export const HELP_GROUPS = [
  'MATERIAL',
  'CRAFT',
  'TRANSPORT',
  'MACHINERY',
  'EXPERT',
  'VOLUNTEER',
] as const;
export type HelpGroup = (typeof HELP_GROUPS)[number];

export const MEASUREMENT_UNITS = [
  'PIECE',
  'METER',
  'SQUARE_METER',
  'CUBIC_METER',
  'KILOGRAM',
  'TON',
  'BAG',
  'PALLET',
  'LITER',
  'SET',
] as const;
export type MeasurementUnit = (typeof MEASUREMENT_UNITS)[number];

export const MATERIAL_CONDITIONS = ['NEW_ONLY', 'NEW_OR_REUSABLE'] as const;
export type MaterialCondition = (typeof MATERIAL_CONDITIONS)[number];

export const CONTACT_METHODS = ['PHONE_CALL', 'SMS', 'VIBER', 'WHATSAPP'] as const;
export type ContactMethod = (typeof CONTACT_METHODS)[number];

export const IMAGE_KINDS = ['BEFORE', 'PROGRESS', 'AFTER'] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];

export const IMAGE_VARIANTS = ['small', 'medium', 'large', 'fallback', 'share'] as const;
export type ImageVariant = (typeof IMAGE_VARIANTS)[number];

export const PROJECT_UPDATE_TYPES = [
  'PROJECT_PUBLISHED',
  'REQUIREMENT_ADDED',
  'MATERIAL_RECEIVED',
  'SERVICE_COMPLETED',
  'FAMILY_UPDATE',
  'PHOTOS_ADDED',
  'WORK_STARTED',
  'PROJECT_COMPLETED',
] as const;
export type ProjectUpdateType = (typeof PROJECT_UPDATE_TYPES)[number];

export const OFFER_STATUSES = [
  'SUBMITTED',
  'ACCEPTED',
  'DECLINED',
  'CANCELLED',
  'SCHEDULED',
  'FULFILLED',
] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

/** Offers a family still has to act on, or is waiting for. */
export const OPEN_OFFER_STATUSES = ['SUBMITTED', 'ACCEPTED', 'SCHEDULED'] as const;

export const CONTRIBUTION_STATUSES = ['CONFIRMED', 'VOIDED'] as const;
export type ContributionStatus = (typeof CONTRIBUTION_STATUSES)[number];

export const ORGANIZATION_STATUSES = ['PENDING_REVIEW', 'PUBLISHED', 'HIDDEN'] as const;
export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];

/** Who offers help on the public list. Its review has the same states as an organization's. */
export const PROVIDER_KINDS = ['PERSON', 'COMPANY'] as const;
export type ProviderKind = (typeof PROVIDER_KINDS)[number];

export const REPORT_REASONS = [
  'MONEY_REQUEST',
  'FALSE_INFORMATION',
  'PRIVACY',
  'INAPPROPRIATE_CONTENT',
  'SAFETY',
  'OTHER',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const CONSENT_TYPES = [
  'PRIVACY_POLICY',
  'TERMS_OF_USE',
  'PUBLIC_PHONE',
  'PUBLIC_PROJECT',
  'COMPLETED_SHOWCASE',
  'OFFER_CONTACT',
  'PUBLIC_RECOGNITION',
  'PUBLIC_PROVIDER',
] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

export const NOTIFICATION_TYPES = [
  'ACCOUNT_VERIFICATION',
  'PASSWORD_RESET',
  'PASSWORD_CHANGED',
  'PROJECT_APPROVED',
  'PROJECT_CHANGES_REQUESTED',
  'PROJECT_REJECTED',
  'PROJECT_SUSPENDED',
  'PROJECT_MODERATED',
  'OFFER_RECEIVED',
  'OFFER_CONFIRMATION',
  'OFFER_ACCEPTED',
  'OFFER_DECLINED',
  'OFFER_CANCELLED',
  'OFFER_NOT_NEEDED',
  'ACCOUNT_DELETION_REQUESTED',
  'ACCOUNT_DELETED',
  'OFFERS_RECEIVED',
  'OFFERS_SENT',
  'OFFERS_WAITING',
  'HELP_CHECK',
  'DRAFT_REMINDER',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Whether somebody has already agreed to bring what is still missing. */
export const ARRANGEMENTS = ['NONE', 'PARTIAL', 'FULL'] as const;
export type Arrangement = (typeof ARRANGEMENTS)[number];

export const VISIT_DEVICES = ['MOBILE', 'TABLET', 'DESKTOP'] as const;
export type VisitDevice = (typeof VISIT_DEVICES)[number];

/** Where a visit came from. OTHER is another site, whose name is stored next to it. */
export const VISIT_SOURCES = [
  'DIRECT',
  'GOOGLE',
  'OTHER_SEARCH',
  'FACEBOOK',
  'INSTAGRAM',
  'TIKTOK',
  'VIBER',
  'WHATSAPP',
  'X',
  'YOUTUBE',
  'OTHER',
] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number];

export const MODERATION_ACTIONS = [
  'APPROVED',
  'CHANGES_REQUESTED',
  'REJECTED',
  'SUSPENDED',
  'RESTORED',
  'REVIEWED_AFTER_CHANGE',
  'CONTENT_REDACTED',
  'CONTACT_REMOVED',
  'IMAGE_HIDDEN',
  'IMAGE_RESTORED',
  'UPDATE_HIDDEN',
  'UPDATE_RESTORED',
  'URGENCY_APPROVED',
  'URGENCY_DECLINED',
  'DAMAGE_VERIFIED',
  'DAMAGE_VERIFICATION_REMOVED',
] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];
