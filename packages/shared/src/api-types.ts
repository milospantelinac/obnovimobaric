/**
 * The shape of API responses. The backend mappers return these types and the frontend consumes them,
 * so a change on one side is a compile error on the other.
 *
 * "Public" types may be shown to anybody. They never contain a phone number, an e-mail address or an
 * owner's identity.
 */
import type {
  Arrangement,
  ConsentType,
  ContactMethod,
  ContributionStatus,
  DamageType,
  DamageVerificationStatus,
  HelpGroup,
  ImageKind,
  MaterialCondition,
  MeasurementUnit,
  ModerationAction,
  ModerationStatus,
  OfferStatus,
  OrganizationStatus,
  Priority,
  ProjectStatus,
  ProjectUpdateType,
  ProviderKind,
  PublicProjectStatus,
  ReportReason,
  ReportStatus,
  RequirementStatus,
  RequirementType,
  SafetyAssessmentStatus,
  UrgencyCriterion,
  UrgencyStatus,
  UserRole,
  UserStatus,
  VisitDevice,
  VisitSource,
} from './enums.js';
import type { AdminAction, OwnerAction } from './lifecycle.js';
import type { ProjectProgress } from './progress.js';

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiErrorDetail {
  path: string;
  message: string;
}

export interface ApiErrorBody {
  statusCode: number;
  code: string;
  message: string;
  errors?: ApiErrorDetail[];
  requestId?: string;
}

/* ---------------------------------------------------------------- initiative */

export interface InitiativeInfo {
  slug: string;
  name: string;
  /** The database contains made-up families. Every page has to say so. */
  isDemo: boolean;
  settlements: { id: string; slug: string; name: string }[];
}

export interface PublicStatistics {
  publishedProjects: number;
  activeMaterialRequirements: number;
  activeServiceRequirements: number;
  confirmedMaterialDonations: number;
  completedProjects: number;
}

/* ---------------------------------------------------------------- categories */

export interface CategoryInfo {
  id: string;
  slug: string;
  name: string;
  type: RequirementType;
  group: HelpGroup;
  defaultUnit: MeasurementUnit | null;
  safetyNote: string | null;
}

export type CategoryRef = Pick<CategoryInfo, 'slug' | 'name' | 'group'>;

export interface AdminCategory extends CategoryInfo {
  isActive: boolean;
  sortOrder: number;
  requirementCount: number;
}

/* ------------------------------------------------------------------- images */

export interface PublicImage {
  id: string;
  kind: ImageKind;
  alt: string;
  caption: string | null;
  /** Size of the largest variant, so that the page can reserve space before it loads. */
  width: number;
  height: number;
  isCover: boolean;
  /** For an "after" photograph: the "before" photograph of the same place. */
  beforeImageId: string | null;
  requirementId: string | null;
  createdAt: string;
}

export interface OwnerImage extends PublicImage {
  sortOrder: number;
  /** Set when a moderator removed the photograph from the public page. */
  hiddenReason: string | null;
}

/* ------------------------------------------------------------- requirements */

export interface MaterialDetails {
  dimensions: string | null;
  specifications: string | null;
  condition: MaterialCondition;
}

export interface ServiceDetails {
  estimatedScope: string | null;
  estimatedDuration: string | null;
  workersNeeded: number | null;
  requiredQualifications: string | null;
  safetyRestrictions: string | null;
}

export interface PublicRequirement {
  id: string;
  type: RequirementType;
  category: CategoryRef;
  title: string;
  description: string | null;
  status: RequirementStatus;
  priority: Priority;
  unit: MeasurementUnit | null;
  requiredQuantity: number | null;
  confirmedQuantity: number;
  remainingQuantity: number | null;
  /** Agreed with somebody, but not here yet. It never counts as help that has arrived. */
  arrangement: Arrangement;
  /** How much of what is missing was agreed, if only a part was and the amount is known. */
  arrangedQuantity: number | null;
  material: MaterialDetails | null;
  service: ServiceDetails | null;
  safetyNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OwnerRequirement extends PublicRequirement {
  categoryId: string;
  urgencyStatus: UrgencyStatus;
  urgencyCriterion: UrgencyCriterion | null;
  /** The family itself said that this is arranged, for example over the phone. */
  markedArranged: boolean;
  openOffers: number;
  contributionCount: number;
}

export interface ProjectLocation {
  settlement: string;
  settlementSlug: string;
  area: string | null;
}

/** A need shown outside its project, in the materials and services directories. */
export interface DirectoryRequirement extends PublicRequirement {
  project: {
    slug: string;
    title: string;
    location: ProjectLocation;
    hasPublicPhone: boolean;
  };
}

export interface CategorySummary {
  category: CategoryRef;
  /** One entry per unit: pieces and square metres are never added together. */
  quantities: { unit: MeasurementUnit; outstanding: number }[];
  projectCount: number;
  requirementCount: number;
  urgentCount: number;
}

/* ----------------------------------------------------------------- projects */

export interface ProjectCard {
  id: string;
  slug: string;
  title: string;
  summary: string;
  location: ProjectLocation;
  status: PublicProjectStatus;
  priority: Priority;
  publishedAt: string;
  lastActivityAt: string;
  completedAt: string | null;
  cover: PublicImage | null;
  /** All photographs that visitors can see, including the cover. */
  photoCount: number;
  progress: ProjectProgress;
  topNeeds: Pick<
    PublicRequirement,
    'id' | 'type' | 'category' | 'title' | 'priority' | 'remainingQuantity' | 'unit'
  >[];
  /** The categories of everything that is still missing, also of what isn't in `topNeeds`. */
  outstandingCategories: string[];
  outstandingCount: number;
}

/** For search engines: only the address and the date, only for public projects. */
export interface SitemapEntry {
  slug: string;
  updatedAt: string;
}

export interface PublicProjectUpdate {
  id: string;
  type: ProjectUpdateType;
  title: string | null;
  body: string | null;
  quantity: number | null;
  unit: MeasurementUnit | null;
  /** Only with the donor's recorded consent. */
  recognizedDonor: { name: string; slug: string } | null;
  images: PublicImage[];
  createdAt: string;
}

/** An entry of the timeline as its owner sees it, including one that a moderator has hidden. */
export interface OwnerProjectUpdate extends PublicProjectUpdate {
  isHidden: boolean;
}

export interface ProjectDetail extends Omit<
  ProjectCard,
  'topNeeds' | 'summary' | 'photoCount' | 'outstandingCategories'
> {
  description: string;
  damageDescription: string | null;
  assistanceSummary: string | null;
  completedWorkSummary: string | null;
  damageTypes: DamageType[];
  safetyAssessmentStatus: SafetyAssessmentStatus;
  /** Reviewed by an administrator. Says nothing about the damage itself. */
  reviewedAt: string | null;
  damageVerification: {
    status: DamageVerificationStatus;
    verifiedAt: string | null;
    source: string | null;
  };
  /** Whether a phone number can be revealed. The number itself has its own endpoint. */
  contact: {
    hasPublicPhone: boolean;
    displayName: string | null;
    preferredHours: string | null;
    preferredMethods: ContactMethod[];
  };
  images: PublicImage[];
  requirements: PublicRequirement[];
  updates: PublicProjectUpdate[];
}

/** Returned only by `POST /projects/:id/contact/reveal`. */
export interface RevealedContact {
  displayName: string;
  phone: string;
  phoneDisplay: string;
  preferredHours: string | null;
  preferredMethods: ContactMethod[];
}

/* -------------------------------------------------------------------- owner */

export interface ModerationEntry {
  id: string;
  action: ModerationAction;
  reason: string | null;
  createdAt: string;
}

export interface SubmissionIssue {
  /** The step of the wizard on which it can be fixed. */
  step: 'contact' | 'damage' | 'photos' | 'materials' | 'services' | 'account';
  message: string;
}

export interface OwnerProjectSummary {
  id: string;
  slug: string;
  title: string;
  status: ProjectStatus;
  suspended: boolean;
  cover: OwnerImage | null;
  progress: ProjectProgress;
  openOffers: number;
  lastActivityAt: string;
  createdAt: string;
  publishedAt: string | null;
}

export interface OwnerProject extends OwnerProjectSummary {
  description: string;
  damageDescription: string | null;
  assistanceSummary: string | null;
  completedWorkSummary: string | null;
  damageTypes: DamageType[];
  settlementId: string;
  approximateLocation: string | null;
  location: ProjectLocation;
  safetyAssessmentStatus: SafetyAssessmentStatus;
  moderationStatus: ModerationStatus;
  damageVerificationStatus: DamageVerificationStatus;
  showcaseConsent: boolean;
  publicationConsent: boolean;
  contact: OwnerContact;
  images: OwnerImage[];
  requirements: OwnerRequirement[];
  moderation: ModerationEntry[];
  availableActions: OwnerAction[];
  /** Empty when the project can be submitted. */
  submissionIssues: SubmissionIssue[];
  completedAt: string | null;
}

export interface OwnerContact {
  displayName: string;
  phone: string | null;
  isPublic: boolean;
  consentedAt: string | null;
  preferredHours: string | null;
  preferredMethods: ContactMethod[];
}

export interface OwnerContribution {
  id: string;
  requirement: { id: string; title: string; type: RequirementType; unit: MeasurementUnit | null };
  quantity: number | null;
  completedScope: string | null;
  completesRequirement: boolean;
  status: ContributionStatus;
  donorLabel: string | null;
  note: string | null;
  offerId: string | null;
  organization: { name: string; slug: string } | null;
  confirmedAt: string;
  voidedAt: string | null;
  voidReason: string | null;
}

export interface OwnerOffer {
  id: string;
  requirement: { id: string; title: string; type: RequirementType; unit: MeasurementUnit | null };
  remainingQuantity: number | null;
  donorName: string;
  donorPhone: string | null;
  donorPhoneDisplay: string | null;
  donorEmail: string | null;
  organization: { name: string; slug: string } | null;
  quantity: number | null;
  description: string;
  availability: string | null;
  message: string | null;
  status: OfferStatus;
  declineReason: string | null;
  scheduledFor: string | null;
  createdAt: string;
  updatedAt: string;
}

/* -------------------------------------------------------------------- donor */

/** What came of an offer for several needs at once. */
export interface BulkOfferResult {
  sent: number;
  projectCount: number;
  /** Titles of needs that were closed in the meantime, or for which this person already offered. */
  skipped: string[];
}

export interface DonorOffer {
  id: string;
  requirement: { id: string; title: string; type: RequirementType; unit: MeasurementUnit | null };
  project: { slug: string | null; title: string };
  quantity: number | null;
  description: string;
  status: OfferStatus;
  declineReason: string | null;
  scheduledFor: string | null;
  /** What the family confirmed, not what was offered. */
  confirmedQuantity: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicOrganization {
  slug: string;
  name: string;
  hasLogo: boolean;
  website: string | null;
  businessActivity: string;
  description: string | null;
  assistanceTypes: HelpGroup[];
  contactPhone: string | null;
  contactPhoneDisplay: string | null;
  contactEmail: string | null;
  confirmedContributions: {
    title: string;
    projectTitle: string;
    projectSlug: string;
    confirmedAt: string;
  }[];
}

/** Organizations that agreed to be named, in alphabetical order. There is no ranking. */
export interface OrganizationCard extends Pick<
  PublicOrganization,
  'slug' | 'name' | 'hasLogo' | 'businessActivity' | 'assistanceTypes'
> {
  confirmedContributionCount: number;
}

export interface OwnOrganization {
  id: string;
  slug: string;
  name: string;
  hasLogo: boolean;
  website: string | null;
  businessActivity: string;
  description: string | null;
  assistanceTypes: HelpGroup[];
  contactPhone: string | null;
  contactEmail: string | null;
  contactPublic: boolean;
  recognitionConsent: boolean;
  status: OrganizationStatus;
  reviewNote: string | null;
}

/** An offer of help on the public list. The phone number has to be asked for, as with a family. */
export interface ProviderCard {
  id: string;
  kind: ProviderKind;
  name: string;
  assistanceTypes: HelpGroup[];
  description: string;
  area: string;
  contactHours: string | null;
  contactMethods: ContactMethod[];
}

export interface OwnProvider extends ProviderCard {
  phone: string;
  /** False while the owner has taken a break. */
  isActive: boolean;
  status: OrganizationStatus;
  reviewNote: string | null;
}

/* ------------------------------------------------------------------ account */

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  roles: UserRole[];
  status: UserStatus;
  emailVerified: boolean;
  deletionScheduledFor: string | null;
}

export interface GivenConsent {
  type: ConsentType;
  version: string;
  /** The project it was given for. Null for consents about the account itself. */
  projectTitle: string | null;
  grantedAt: string;
  withdrawnAt: string | null;
}

export interface UserProfile extends SessionUser {
  phone: string | null;
  contactHours: string | null;
  remindersEnabled: boolean;
  createdAt: string;
  consents: GivenConsent[];
}

/**
 * Everything stored about one person, as a file they can keep. Offers received are left out, because
 * they contain the personal data of donors.
 */
export interface PersonalDataExport {
  exportedAt: string;
  account: UserProfile;
  projects: OwnerProject[];
  receivedContributions: OwnerContribution[];
  sentOffers: DonorOffer[];
  organization: OwnOrganization | null;
  provider: OwnProvider | null;
}

/** Solved by the browser before it sends a form, see `GET /captcha`. */
export interface CaptchaChallenge {
  salt: string;
  /** SHA-256 of `salt:number` in hexadecimal. The number is what has to be found. */
  challenge: string;
  max: number;
  signature: string;
}

export interface SessionInfo {
  id: string;
  current: boolean;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string;
}

/* ----------------------------------------------------------- administration */

export interface AdminOverview {
  pendingProjects: number;
  changedProjects: number;
  urgencyRequests: number;
  openReports: number;
  pendingOrganizations: number;
  pendingProviders: number;
  waitingOffers: number;
  failedNotifications: number;
}

/**
 * A family that hasn't answered for a while. Who offered and what isn't here: that is between the
 * donor and the family.
 */
export interface AdminWaitingOffers {
  project: { id: string; slug: string; title: string; location: ProjectLocation };
  owner: { displayName: string; email: string };
  /** Only if the family made it public. */
  publicPhone: string | null;
  offerCount: number;
  oldestAt: string;
  remindedAt: string | null;
}

export interface AdminStatistics extends PublicStatistics {
  projectsByStatus: Partial<Record<ProjectStatus, number>>;
  activeUsers: number;
  organizations: number;
  providers: number;
  offersLast30Days: number;
  contributionsLast30Days: number;
  medianReviewHours: number | null;
}

export interface AdminProjectRow {
  id: string;
  slug: string;
  title: string;
  status: ProjectStatus;
  suspended: boolean;
  changedAfterReview: boolean;
  urgencyRequests: number;
  openReports: number;
  owner: { id: string; displayName: string; emailVerified: boolean };
  location: ProjectLocation;
  submittedAt: string | null;
  createdAt: string;
}

export interface AdminModerationEntry extends ModerationEntry {
  internalNote: string | null;
  moderator: string;
}

export interface AdminProject extends Omit<
  OwnerProject,
  'availableActions' | 'submissionIssues' | 'moderation' | 'contact'
> {
  owner: {
    id: string;
    displayName: string;
    email: string;
    emailVerified: boolean;
    status: UserStatus;
  };
  contact: OwnerContact;
  availableActions: AdminAction[];
  moderation: AdminModerationEntry[];
  updates: OwnerProjectUpdate[];
  reports: AdminReport[];
  changedAfterReview: boolean;
  submittedAt: string | null;
  damageVerifiedAt: string | null;
  damageVerificationSource: string | null;
}

export interface AdminUserRow {
  id: string;
  email: string;
  displayName: string;
  roles: UserRole[];
  status: UserStatus;
  emailVerified: boolean;
  projectCount: number;
  createdAt: string;
  lastLoginAt: string | null;
  suspensionReason: string | null;
}

export interface AdminOrganization extends OwnOrganization {
  owner: { id: string; displayName: string; email: string };
  createdAt: string;
}

export interface AdminProvider extends OwnProvider {
  owner: { id: string; displayName: string; email: string };
  createdAt: string;
}

/** One visit: everything that the same device opened without a break of half an hour. */
export interface AdminVisit {
  id: string;
  startedAt: string;
  ipAddress: string;
  /** Two letters, ISO 3166-1. Null if the address isn't in the list of countries. */
  country: string | null;
  device: VisitDevice;
  browser: string;
  system: string;
  source: VisitSource;
  /** The other site, if the source is one that we have no name for. */
  referrer: string | null;
  landingPath: string;
  pageViews: number;
}

export interface VisitCount {
  /** A country, a browser, a page… Null is "unknown". */
  key: string | null;
  visits: number;
}

export interface VisitSummary {
  visits: number;
  /** Different IP addresses. One household or one mobile operator may share an address. */
  addresses: number;
  pageViews: number;
  /** Visits in the period of the same length before this one. */
  previousVisits: number | null;
  /** One entry per hour or per day, also for those without visits. */
  timeline: { start: string; visits: number; pageViews: number }[];
  step: 'hour' | 'day';
  countries: VisitCount[];
  sources: VisitCount[];
  devices: VisitCount[];
  browsers: VisitCount[];
  systems: VisitCount[];
  pages: VisitCount[];
}

export interface AdminReport {
  id: string;
  reason: ReportReason;
  description: string;
  status: ReportStatus;
  reporterContact: string | null;
  resolution: string | null;
  project: { id: string; slug: string; title: string } | null;
  organization: { slug: string; name: string } | null;
  provider: { id: string; name: string } | null;
  handledBy: string | null;
  createdAt: string;
  handledAt: string | null;
}

export interface AdminVerification {
  id: string;
  action: ModerationAction;
  reason: string | null;
  internalNote: string | null;
  moderator: string;
  project: { id: string; slug: string; title: string };
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  actor: string | null;
  entityType: string;
  entityId: string | null;
  /** The present name of what the entry is about. The log itself keeps only the identifier. */
  subject: string | null;
  /** Set when the entry is about a project, or about a report of one. */
  projectId: string | null;
  metadata: Record<string, unknown> | null;
  requestId: string | null;
  createdAt: string;
}
