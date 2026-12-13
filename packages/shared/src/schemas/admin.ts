import { LIMITS } from '../constants.js';
import { HELP_GROUPS, MEASUREMENT_UNITS, REPORT_STATUSES, REQUIREMENT_TYPES } from '../enums.js';
import { line, optional, text } from './fields.js';
import { z } from './zod.js';

/** Shown to the owner, so it has to explain what to do. */
const reason = text(10, 1000);
const internalNote = optional(text(0, 1000));

export const moderateProjectSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('APPROVE'), internalNote }),
  z.object({ action: z.literal('REQUEST_CHANGES'), reason, internalNote }),
  z.object({ action: z.literal('REJECT'), reason, internalNote }),
  z.object({ action: z.literal('SUSPEND'), reason, internalNote }),
  z.object({ action: z.literal('RESTORE'), internalNote }),
]);
export type ModerateProjectInput = z.input<typeof moderateProjectSchema>;
export type ModerateProjectData = z.output<typeof moderateProjectSchema>;

export const urgencyDecisionSchema = z
  .object({ approve: z.boolean(), reason: optional(text(0, 500)) })
  .superRefine((value, context) => {
    if (!value.approve && (value.reason ?? '').length < 10) {
      context.addIssue({
        code: 'custom',
        path: ['reason'],
        message: 'Objasnite porodici zašto oznaka nije potvrđena (najmanje 10 znakova).',
      });
    }
  });
export type UrgencyDecisionInput = z.input<typeof urgencyDecisionSchema>;

/** Records a verification that somebody else carried out. The source is shown publicly. */
export const damageVerificationSchema = z.discriminatedUnion('verified', [
  z.object({ verified: z.literal(true), source: line(10, 200), internalNote }),
  z.object({ verified: z.literal(false), reason, internalNote }),
]);
export type DamageVerificationInput = z.input<typeof damageVerificationSchema>;
export type DamageVerificationData = z.output<typeof damageVerificationSchema>;

export const redactProjectSchema = z.object({
  title: line(1, LIMITS.title.max).optional(),
  description: text(0, LIMITS.description.max).optional(),
  damageDescription: optional(text(0, LIMITS.longText.max)),
  assistanceSummary: optional(text(0, LIMITS.longText.max)),
  completedWorkSummary: optional(text(0, LIMITS.longText.max)),
  approximateLocation: optional(line(0, 80)),
  reason,
});
export type RedactProjectInput = z.input<typeof redactProjectSchema>;
export type RedactProjectData = z.output<typeof redactProjectSchema>;

export const redactRequirementSchema = z.object({
  title: line(LIMITS.requirementTitle.min, LIMITS.requirementTitle.max),
  description: optional(text(0, 1000)),
  reason,
});
export type RedactRequirementInput = z.input<typeof redactRequirementSchema>;
export type RedactRequirementData = z.output<typeof redactRequirementSchema>;

export const hideContentSchema = z
  .object({ hidden: z.boolean(), reason: optional(text(0, 500)) })
  .superRefine((value, context) => {
    if (value.hidden && (value.reason ?? '').length < 10) {
      context.addIssue({
        code: 'custom',
        path: ['reason'],
        message: 'Navedite razlog (najmanje 10 znakova). Vlasnik projekta će ga videti.',
      });
    }
  });
export type HideContentInput = z.input<typeof hideContentSchema>;

export const removeContactSchema = z.object({ reason });

export const moderateUserSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('SUSPEND'), reason }),
  z.object({ action: z.literal('REACTIVATE') }),
]);
export type ModerateUserInput = z.input<typeof moderateUserSchema>;

export const reviewOrganizationSchema = z.object({
  status: z.enum(['PUBLISHED', 'HIDDEN']),
  reviewNote: optional(text(0, 500)),
});
export type ReviewOrganizationInput = z.input<typeof reviewOrganizationSchema>;

export const updateReportSchema = z
  .object({ status: z.enum(REPORT_STATUSES), resolution: optional(text(0, 1000)) })
  .superRefine((value, context) => {
    const closing = value.status === 'RESOLVED' || value.status === 'DISMISSED';
    if (closing && !value.resolution) {
      context.addIssue({
        code: 'custom',
        path: ['resolution'],
        message: 'Zabeležite šta je preduzeto.',
      });
    }
  });
export type UpdateReportInput = z.input<typeof updateReportSchema>;

export const categorySchema = z
  .object({
    name: line(2, 80),
    type: z.enum(REQUIREMENT_TYPES),
    group: z.enum(HELP_GROUPS),
    defaultUnit: z.enum(MEASUREMENT_UNITS).nullish(),
    safetyNote: optional(text(0, 500)),
    sortOrder: z.number().int().min(0).max(1000),
    isActive: z.boolean(),
  })
  .superRefine((value, context) => {
    if ((value.type === 'MATERIAL') !== (value.group === 'MATERIAL')) {
      context.addIssue({
        code: 'custom',
        path: ['group'],
        message: 'Grupa ne odgovara vrsti kategorije.',
      });
    }
  });
export type CategoryInput = z.input<typeof categorySchema>;
export type CategoryData = z.output<typeof categorySchema>;
