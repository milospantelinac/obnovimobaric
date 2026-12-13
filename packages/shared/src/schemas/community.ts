import { LIMITS } from '../constants.js';
import { CONTACT_METHODS, HELP_GROUPS, PROVIDER_KINDS, REPORT_REASONS } from '../enums.js';
import {
  idField,
  line,
  optional,
  optionalEmailField,
  optionalPhoneField,
  optionalUrlField,
  phoneField,
  publicLine,
  publicText,
  requiredConsent,
  text,
  trapField,
} from './fields.js';
import { z } from './zod.js';

const slugField = z.string().regex(/^[a-z0-9-]{1,120}$/);

export const reportSchema = z.object({
  projectSlug: slugField.nullish(),
  organizationSlug: slugField.nullish(),
  providerId: idField.nullish(),
  reason: z.enum(REPORT_REASONS),
  description: text(10, LIMITS.longText.max),
  /** Optional: people must be able to report without leaving a name. */
  contact: optional(line(0, 150)),
  trap: trapField,
});
export type ReportInput = z.input<typeof reportSchema>;
export type ReportData = z.output<typeof reportSchema>;

export const organizationSchema = z
  .object({
    name: publicLine(LIMITS.organizationName.min, LIMITS.organizationName.max),
    website: optionalUrlField,
    businessActivity: publicLine(3, 150),
    description: optional(publicText(0, 1500)),
    assistanceTypes: z.array(z.enum(HELP_GROUPS)).min(1).max(HELP_GROUPS.length),
    contactPhone: optionalPhoneField,
    contactEmail: optionalEmailField,
    contactPublic: z.boolean(),
    recognitionConsent: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.contactPublic && !value.contactPhone && !value.contactEmail) {
      context.addIssue({
        code: 'custom',
        path: ['contactPhone'],
        message: 'Unesite telefon ili e-poštu koju želite da objavite.',
      });
    }
  });
export type OrganizationInput = z.input<typeof organizationSchema>;
export type OrganizationData = z.output<typeof organizationSchema>;

/** What a company or a person offers on the public list. The phone number is the point of it. */
export const providerSchema = z.object({
  kind: z.enum(PROVIDER_KINDS),
  name: publicLine(LIMITS.displayName.min, LIMITS.organizationName.max),
  assistanceTypes: z.array(z.enum(HELP_GROUPS)).min(1).max(HELP_GROUPS.length),
  description: publicText(LIMITS.providerDescription.min, LIMITS.providerDescription.max),
  /** Where they are or how far they can come. */
  area: publicLine(2, 80),
  phone: phoneField,
  contactHours: optional(publicLine(0, 80)),
  contactMethods: z.array(z.enum(CONTACT_METHODS)).min(1).max(CONTACT_METHODS.length),
  publicConsent: requiredConsent(
    'Bez ove saglasnosti ponuda ne može da se prikaže na javnom spisku.',
  ),
});
export type ProviderInput = z.input<typeof providerSchema>;
export type ProviderData = z.output<typeof providerSchema>;

export const providerVisibilitySchema = z.object({ isActive: z.boolean() });

/** Sent by every page when it opens. Nothing in it identifies the visitor. */
export const visitSchema = z.object({
  /** Without the query: search terms and secret parts of links aren't recorded. */
  path: z
    .string()
    .max(300)
    .regex(/^\/[^?#]*$/),
  /** Only the host of the previous site. */
  referrer: z.string().max(253).optional(),
  /** `utm_source`, or what Facebook, Google and others add to a link. */
  campaign: z.string().max(60).optional(),
});
export type VisitInput = z.input<typeof visitSchema>;
export type VisitData = z.output<typeof visitSchema>;
