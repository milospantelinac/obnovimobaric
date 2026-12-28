import { LIMITS } from '../constants.js';
import { MATERIAL_CONDITIONS, MEASUREMENT_UNITS, PRIORITIES, URGENCY_CRITERIA } from '../enums.js';
import { MAX_QUANTITY, quantityProblem } from '../units.js';
import { tokenField } from './auth.js';
import {
  idField,
  line,
  optional,
  optionalEmailField,
  optionalPhoneField,
  privateText,
  publicLine,
  publicText,
  requiredConsent,
  trapField,
} from './fields.js';
import { z } from './zod.js';

const quantityField = z
  .number({ error: 'Unesite količinu kao broj.' })
  .positive({ error: 'Količina mora biti veća od nule.' })
  .max(MAX_QUANTITY);

const commonShape = {
  categoryId: idField,
  title: publicLine(LIMITS.requirementTitle.min, LIMITS.requirementTitle.max),
  description: optional(publicText(0, 1000)),
  priority: z.enum(PRIORITIES),
  urgencyCriterion: z.enum(URGENCY_CRITERIA).nullish(),
};

function requireUrgencyCriterion(
  value: { priority: string; urgencyCriterion?: string | null | undefined },
  context: z.RefinementCtx,
): void {
  if (value.priority === 'URGENT' && !value.urgencyCriterion) {
    context.addIssue({
      code: 'custom',
      path: ['urgencyCriterion'],
      message: 'Izaberite zbog čega je hitno.',
    });
  }
}

export const materialRequirementSchema = z
  .object({
    type: z.literal('MATERIAL'),
    ...commonShape,
    requiredQuantity: quantityField,
    unit: z.enum(MEASUREMENT_UNITS),
    dimensions: optional(publicLine(0, 120)),
    specifications: optional(publicText(0, 1000)),
    condition: z.enum(MATERIAL_CONDITIONS),
  })
  .superRefine((value, context) => {
    requireUrgencyCriterion(value, context);
    const problem = quantityProblem(value.requiredQuantity, value.unit);
    if (problem) {
      context.addIssue({ code: 'custom', path: ['requiredQuantity'], message: problem });
    }
  });

export const serviceRequirementSchema = z
  .object({
    type: z.literal('SERVICE'),
    ...commonShape,
    estimatedScope: optional(publicLine(0, 200)),
    estimatedDuration: optional(publicLine(0, 80)),
    workersNeeded: z.number().int().min(1).max(100).nullish(),
    requiredQualifications: optional(publicLine(0, 200)),
    safetyRestrictions: optional(publicText(0, 500)),
  })
  .superRefine(requireUrgencyCriterion);

export const requirementSchema = z.discriminatedUnion('type', [
  materialRequirementSchema,
  serviceRequirementSchema,
]);
export type MaterialRequirementInput = z.input<typeof materialRequirementSchema>;
export type ServiceRequirementInput = z.input<typeof serviceRequirementSchema>;
export type RequirementInput = z.input<typeof requirementSchema>;
export type RequirementData = z.output<typeof requirementSchema>;

/* ------------------------------------------------------------------- offers */

const donorShape = {
  donorName: line(LIMITS.displayName.min, LIMITS.organizationName.max),
  phone: optionalPhoneField,
  email: optionalEmailField,
  description: privateText(5, 1000),
  availability: optional(line(0, 200)),
  message: optional(privateText(0, 1000)),
  /** Offer on behalf of the signed-in user's organization. */
  asOrganization: z.boolean().optional(),
  privacyConsent: requiredConsent(
    'Da bismo porodici prosledili Vaš kontakt, potrebna je Vaša saglasnost.',
  ),
  trap: trapField,
};

function requireContact(
  value: { phone?: string | null | undefined; email?: string | null | undefined },
  context: z.RefinementCtx,
): void {
  if (value.phone || value.email) return;
  context.addIssue({
    code: 'custom',
    path: ['phone'],
    message: 'Unesite broj telefona ili adresu e-pošte, da bi porodica mogla da Vam se javi.',
  });
}

export const offerSchema = z
  .object({ ...donorShape, quantity: quantityField.nullish() })
  .superRefine(requireContact);
export type OfferInput = z.input<typeof offerSchema>;
export type OfferData = z.output<typeof offerSchema>;

/** One form for several needs, also of different families. Only for somebody who is signed in. */
export const bulkOfferSchema = z
  .object({
    ...donorShape,
    items: z
      .array(z.object({ requirementId: idField, quantity: quantityField.nullish() }))
      .min(1)
      .max(LIMITS.needsPerBulkOffer)
      .refine(
        (items) => new Set(items.map(({ requirementId }) => requirementId)).size === items.length,
      ),
  })
  .superRefine(requireContact);
export type BulkOfferInput = z.input<typeof bulkOfferSchema>;
export type BulkOfferData = z.output<typeof bulkOfferSchema>;

/** "Somebody will bring this", said by the family. */
export const arrangementSchema = z.object({ arranged: z.boolean() });

export const respondToOfferSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ACCEPT') }),
  z.object({ action: z.literal('DECLINE'), reason: optional(privateText(0, 500)) }),
  z.object({ action: z.literal('SCHEDULE'), scheduledFor: line(3, 120) }),
]);
export type RespondToOfferInput = z.input<typeof respondToOfferSchema>;
export type RespondToOfferData = z.output<typeof respondToOfferSchema>;

export const cancelOfferByTokenSchema = z.object({ token: tokenField });

/* ------------------------------------------------------------ contributions */

const contributionShape = {
  offerId: idField.nullish(),
  /** Who helped, for the family's own records. Never shown publicly. */
  donorLabel: optional(line(0, 120)),
  note: optional(privateText(0, 500)),
  /** Created once per dialog, so a second tap on a slow connection can't record a second delivery. */
  idempotencyKey: idField,
};

export const confirmContributionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('MATERIAL'), quantity: quantityField, ...contributionShape }),
  z.object({
    type: z.literal('SERVICE'),
    /** Shown in the public timeline. */
    completedScope: publicLine(3, 200),
    completesRequirement: z.boolean(),
    ...contributionShape,
  }),
]);
export type ConfirmContributionInput = z.input<typeof confirmContributionSchema>;
export type ConfirmContributionData = z.output<typeof confirmContributionSchema>;

export const voidContributionSchema = z.object({ reason: line(3, 300) });
