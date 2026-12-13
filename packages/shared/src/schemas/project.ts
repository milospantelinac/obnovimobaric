import { LIMITS } from '../constants.js';
import {
  CONTACT_METHODS,
  DAMAGE_TYPES,
  IMAGE_KINDS,
  SAFETY_ASSESSMENT_STATUSES,
} from '../enums.js';
import { OWNER_ACTIONS } from '../lifecycle.js';
import { looksLikeExactAddress } from '../sensitive-content.js';
import { idField, line, optional, optionalPhoneField, publicLine, publicText } from './fields.js';
import { z } from './zod.js';

const detailsShape = {
  settlementId: idField,
  approximateLocation: optional(
    publicLine(0, 80).refine((value) => !looksLikeExactAddress(value), {
      error:
        'Unesite samo približnu lokaciju, bez kućnog broja. Tačnu adresu dajte lično, kada se dogovorite.',
    }),
  ),
  damageDescription: optional(publicText(0, LIMITS.longText.max)),
  assistanceSummary: optional(publicText(0, LIMITS.longText.max)),
  completedWorkSummary: optional(publicText(0, LIMITS.longText.max)),
  safetyAssessmentStatus: z.enum(SAFETY_ASSESSMENT_STATUSES),
};

/** A draft may be unfinished: people should be able to save, look for a photograph and come back. */
export const projectDraftSchema = z.object({
  ...detailsShape,
  title: publicLine(1, LIMITS.title.max),
  description: publicText(0, LIMITS.description.max),
  damageTypes: z.array(z.enum(DAMAGE_TYPES)).max(DAMAGE_TYPES.length),
});
export type ProjectDraftInput = z.input<typeof projectDraftSchema>;
export type ProjectDraftData = z.output<typeof projectDraftSchema>;

/** What a project needs before anybody else sees it. */
export const projectDetailsSchema = z.object({
  ...detailsShape,
  title: publicLine(LIMITS.title.min, LIMITS.title.max),
  description: publicText(LIMITS.description.min, LIMITS.description.max),
  damageTypes: z.array(z.enum(DAMAGE_TYPES)).min(1).max(DAMAGE_TYPES.length),
});

/** Step 1 of the wizard, and the contact section of the dashboard. */
export const projectContactSchema = z
  .object({
    displayName: line(LIMITS.displayName.min, LIMITS.displayName.max),
    /** Required only if the number is to be public. */
    phone: optionalPhoneField,
    preferredHours: optional(publicLine(0, 80)),
    preferredMethods: z.array(z.enum(CONTACT_METHODS)).min(1).max(CONTACT_METHODS.length),
    publishPhone: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.publishPhone && !value.phone) {
      context.addIssue({
        code: 'custom',
        path: ['phone'],
        message: 'Unesite broj telefona koji želite da objavite.',
      });
    }
  });
export type ProjectContactInput = z.input<typeof projectContactSchema>;
export type ProjectContactData = z.output<typeof projectContactSchema>;

export const createProjectSchema = z.object({ contact: projectContactSchema });
export type CreateProjectInput = z.input<typeof createProjectSchema>;

export const projectActionSchema = z.object({
  action: z.enum(OWNER_ACTIONS),
  /** Required with SUBMIT. */
  publicationConsent: z.boolean().optional(),
  showcaseConsent: z.boolean().optional(),
});
export type ProjectActionInput = z.input<typeof projectActionSchema>;

export const updateImageSchema = z.object({
  kind: z.enum(IMAGE_KINDS),
  alt: optional(publicLine(0, LIMITS.imageText.max)),
  caption: optional(publicLine(0, LIMITS.imageText.max)),
  beforeImageId: idField.nullish(),
  requirementId: idField.nullish(),
});
export type UpdateImageInput = z.input<typeof updateImageSchema>;

export const orderImagesSchema = z.object({
  imageIds: z.array(idField).min(1).max(LIMITS.imagesPerProject),
  coverImageId: idField.nullish(),
});
export type OrderImagesInput = z.input<typeof orderImagesSchema>;

/** Text fields that travel next to the file in a multipart upload. */
export const uploadImageSchema = z.object({
  kind: z.enum(IMAGE_KINDS).default('BEFORE'),
  alt: optional(publicLine(0, LIMITS.imageText.max)),
  updateId: idField.optional(),
});

export const projectUpdateSchema = z.object({
  title: optional(publicLine(0, 100)),
  body: publicText(5, LIMITS.longText.max),
});
export type ProjectUpdateInput = z.input<typeof projectUpdateSchema>;
