import * as shared from '@obnovimo/shared';
import { describe, expect, it } from 'vitest';
import * as database from '../../src/generated/prisma/enums.js';

/** The database and the interface each have their own list. They must stay the same. */
const PAIRS: [string, readonly string[], Record<string, string>][] = [
  ['UserRole', shared.USER_ROLES, database.UserRole],
  ['UserStatus', shared.USER_STATUSES, database.UserStatus],
  ['ProjectStatus', shared.PROJECT_STATUSES, database.ProjectStatus],
  ['ModerationStatus', shared.MODERATION_STATUSES, database.ModerationStatus],
  [
    'DamageVerificationStatus',
    shared.DAMAGE_VERIFICATION_STATUSES,
    database.DamageVerificationStatus,
  ],
  ['SafetyAssessmentStatus', shared.SAFETY_ASSESSMENT_STATUSES, database.SafetyAssessmentStatus],
  ['DamageType', shared.DAMAGE_TYPES, database.DamageType],
  ['RequirementType', shared.REQUIREMENT_TYPES, database.RequirementType],
  ['RequirementStatus', shared.REQUIREMENT_STATUSES, database.RequirementStatus],
  ['Priority', shared.PRIORITIES, database.Priority],
  ['UrgencyStatus', shared.URGENCY_STATUSES, database.UrgencyStatus],
  ['UrgencyCriterion', shared.URGENCY_CRITERIA, database.UrgencyCriterion],
  ['HelpGroup', shared.HELP_GROUPS, database.HelpGroup],
  ['MeasurementUnit', shared.MEASUREMENT_UNITS, database.MeasurementUnit],
  ['MaterialCondition', shared.MATERIAL_CONDITIONS, database.MaterialCondition],
  ['OfferStatus', shared.OFFER_STATUSES, database.OfferStatus],
  ['ContributionStatus', shared.CONTRIBUTION_STATUSES, database.ContributionStatus],
  ['ContactMethod', shared.CONTACT_METHODS, database.ContactMethod],
  ['ImageKind', shared.IMAGE_KINDS, database.ImageKind],
  ['ProjectUpdateType', shared.PROJECT_UPDATE_TYPES, database.ProjectUpdateType],
  ['ModerationAction', shared.MODERATION_ACTIONS, database.ModerationAction],
  ['OrganizationStatus', shared.ORGANIZATION_STATUSES, database.OrganizationStatus],
  ['ProviderKind', shared.PROVIDER_KINDS, database.ProviderKind],
  ['VisitDevice', shared.VISIT_DEVICES, database.VisitDevice],
  ['VisitSource', shared.VISIT_SOURCES, database.VisitSource],
  ['ReportReason', shared.REPORT_REASONS, database.ReportReason],
  ['ReportStatus', shared.REPORT_STATUSES, database.ReportStatus],
  ['ConsentType', shared.CONSENT_TYPES, database.ConsentType],
  ['NotificationType', shared.NOTIFICATION_TYPES, database.NotificationType],
];

/** Known only to the backend. */
const INTERNAL = ['TokenType', 'NotificationStatus'];

describe('enums', () => {
  it.each(PAIRS)(
    '%s is the same in the database and in the shared package',
    (_name, ours, theirs) => {
      // The order matters, too: the database sorts by it.
      expect([...ours]).toEqual(Object.keys(theirs));
    },
  );

  it('are all compared', () => {
    const compared = [...PAIRS.map(([name]) => name), ...INTERNAL].sort();
    expect(Object.keys(database).sort()).toEqual(compared);
  });
});
