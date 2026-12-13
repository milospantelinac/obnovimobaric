import type { OfferStatus, ProjectStatus } from './enums.js';

/**
 * The life of a reconstruction project, as a table. The API refuses anything that isn't listed here,
 * and the dashboard shows only the buttons that are.
 */

export const OWNER_ACTIONS = [
  'SUBMIT',
  'WITHDRAW',
  'START',
  'COMPLETE',
  'REOPEN',
  'UNPUBLISH',
  'REPUBLISH',
  'ARCHIVE',
] as const;
export type OwnerAction = (typeof OWNER_ACTIONS)[number];

export const ADMIN_ACTIONS = [
  'APPROVE',
  'REQUEST_CHANGES',
  'REJECT',
  'SUSPEND',
  'RESTORE',
] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];

/**
 * 'PREVIOUS' means the status the project had before it was hidden. An approval also returns a
 * project to where it was, so that a house already being rebuilt doesn't go back to the start.
 */
type Target = ProjectStatus | 'PREVIOUS';

interface Transition {
  from: readonly ProjectStatus[];
  to: Target;
}

export const OWNER_TRANSITIONS: Record<OwnerAction, Transition> = {
  SUBMIT: { from: ['DRAFT', 'CHANGES_REQUESTED', 'UNPUBLISHED'], to: 'PENDING_REVIEW' },
  WITHDRAW: { from: ['PENDING_REVIEW'], to: 'DRAFT' },
  START: { from: ['PUBLISHED'], to: 'IN_PROGRESS' },
  COMPLETE: { from: ['PUBLISHED', 'IN_PROGRESS'], to: 'COMPLETED' },
  REOPEN: { from: ['COMPLETED'], to: 'IN_PROGRESS' },
  UNPUBLISH: { from: ['PUBLISHED', 'IN_PROGRESS', 'COMPLETED'], to: 'UNPUBLISHED' },
  REPUBLISH: { from: ['UNPUBLISHED'], to: 'PREVIOUS' },
  ARCHIVE: {
    from: ['DRAFT', 'CHANGES_REQUESTED', 'COMPLETED', 'UNPUBLISHED', 'REJECTED'],
    to: 'ARCHIVED',
  },
};

export const ADMIN_TRANSITIONS: Record<AdminAction, Transition> = {
  APPROVE: { from: ['PENDING_REVIEW'], to: 'PREVIOUS' },
  REQUEST_CHANGES: { from: ['PENDING_REVIEW'], to: 'CHANGES_REQUESTED' },
  REJECT: { from: ['PENDING_REVIEW'], to: 'REJECTED' },
  SUSPEND: { from: ['PUBLISHED', 'IN_PROGRESS', 'COMPLETED'], to: 'UNPUBLISHED' },
  RESTORE: { from: ['UNPUBLISHED'], to: 'PREVIOUS' },
};

export interface LifecycleState {
  status: ProjectStatus;
  /** True when an administrator, not the owner, hid the project. */
  suspended: boolean;
}

export function availableOwnerActions({ status, suspended }: LifecycleState): OwnerAction[] {
  return OWNER_ACTIONS.filter((action) => {
    if (!OWNER_TRANSITIONS[action].from.includes(status)) return false;
    if (status !== 'UNPUBLISHED') return true;
    // Hidden by the owner: show it again. Suspended by an administrator: correct it and resubmit.
    if (action === 'REPUBLISH') return !suspended;
    if (action === 'SUBMIT') return suspended;
    return true;
  });
}

export function availableAdminActions({ status, suspended }: LifecycleState): AdminAction[] {
  return ADMIN_ACTIONS.filter((action) => {
    if (!ADMIN_TRANSITIONS[action].from.includes(status)) return false;
    // If the owner hid the project, only the owner decides whether it becomes public again.
    return action === 'RESTORE' ? suspended : true;
  });
}

/** Statuses in which the owner may change the project and its needs. */
const EDITABLE_STATUSES: readonly ProjectStatus[] = [
  'DRAFT',
  'CHANGES_REQUESTED',
  'PUBLISHED',
  'IN_PROGRESS',
  'COMPLETED',
  'UNPUBLISHED',
];

export function isEditable(status: ProjectStatus): boolean {
  return EDITABLE_STATUSES.includes(status);
}

/** Deliveries can be recorded once the project has been public, including while it is hidden. */
export function canRecordContributions(status: ProjectStatus): boolean {
  return ['PUBLISHED', 'IN_PROGRESS', 'COMPLETED', 'UNPUBLISHED'].includes(status);
}

/** What a family can answer to an offer. An offer becomes FULFILLED only through a confirmed delivery. */
export const OFFER_RESPONSES = {
  ACCEPT: { from: ['SUBMITTED'], to: 'ACCEPTED' },
  SCHEDULE: { from: ['SUBMITTED', 'ACCEPTED', 'SCHEDULED'], to: 'SCHEDULED' },
  DECLINE: { from: ['SUBMITTED', 'ACCEPTED', 'SCHEDULED'], to: 'DECLINED' },
} as const satisfies Record<string, { from: readonly OfferStatus[]; to: OfferStatus }>;
export type OfferResponse = keyof typeof OFFER_RESPONSES;

export function availableOfferResponses(status: OfferStatus): OfferResponse[] {
  return (Object.keys(OFFER_RESPONSES) as OfferResponse[]).filter((response) =>
    (OFFER_RESPONSES[response].from as readonly OfferStatus[]).includes(status),
  );
}
