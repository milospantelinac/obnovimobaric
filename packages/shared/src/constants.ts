export const LIMITS = {
  projectsPerOwner: 5,
  requirementsPerProject: 60,
  imagesPerProject: 30,
  imageBytes: 12 * 1024 * 1024,
  imageMinSide: 320,
  openOffersPerRequirement: 50,
  /** Needs that a company can take over with one form. */
  needsPerBulkOffer: 40,

  title: { min: 8, max: 90 },
  /** Enough to say what happened, short enough that nobody is discouraged. */
  description: { min: 40, max: 4000 },
  longText: { max: 2000 },
  shortText: { max: 300 },
  displayName: { min: 2, max: 60 },
  organizationName: { min: 2, max: 120 },
  providerDescription: { min: 20, max: 1000 },
  requirementTitle: { min: 3, max: 90 },
  imageText: { max: 200 },
  password: { min: 10, max: 128 },
} as const;

/**
 * How many days personal data stays after it stopped being needed. The server deletes by these
 * numbers and the privacy policy shows them, so the two can't contradict each other. The reasons are
 * in docs/privacy.md. (How long backups are kept is a setting of the server.)
 */
export const RETENTION_DAYS = {
  /** Time to think again after asking for the account to be deleted. */
  leavingAccounts: 14,
  closedOffers: 90,
  /** Offers that nobody has answered or confirmed. */
  untouchedOffers: 365,
  reporterContact: 30,
  handledReports: 365,
  endedSessions: 30,
  usedTokens: 7,
  sentNotifications: 7,
  failedNotifications: 30,
  /** Includes the IP address, so nothing about a visit outlives this. */
  visits: 90,
} as const;

/**
 * After how many days a family gets a message. Each one can be switched off in the settings of the
 * account, and nobody gets two of them within `quiet` days.
 */
export const REMINDER_DAYS = {
  /** An offer without an answer. Once for each offer. */
  waitingOffers: 2,
  /** "Has anything arrived?", as long as something is missing. */
  helpCheck: 14,
  /** An application that was started and left. Once. */
  unfinishedDraft: 3,
  quiet: 3,
} as const;

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const PAGE_SIZES = {
  projects: 12,
  directory: 20,
  admin: 25,
  max: 50,
} as const;

/** Suggested when a family starts a project. They can change it, but they don't have to think of one. */
export const DEFAULT_PROJECT_TITLE = 'Pomoć u obnovi porodične kuće';
