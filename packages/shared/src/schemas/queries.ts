import { PAGE_SIZES } from '../constants.js';
import {
  HELP_GROUPS,
  MATERIAL_CONDITIONS,
  ORGANIZATION_STATUSES,
  PRIORITIES,
  PROJECT_STATUSES,
  PUBLIC_PROJECT_STATUSES,
  REPORT_STATUSES,
  REQUIREMENT_TYPES,
  USER_ROLES,
  USER_STATUSES,
  VISIT_DEVICES,
  VISIT_SOURCES,
} from '../enums.js';
import { csvEnum, csvSlugs, idField } from './fields.js';
import { z } from './zod.js';

const page = z.coerce.number().int().min(1).max(10_000).default(1);
const pageSize = (defaultSize: number) =>
  z.coerce.number().int().min(1).max(PAGE_SIZES.max).default(defaultSize);
const search = z.string().trim().max(100).optional();

export const PROJECT_SORTS = ['newest', 'oldest', 'urgent', 'updated'] as const;
export type ProjectSort = (typeof PROJECT_SORTS)[number];

export const PUBLISHED_WITHIN = ['7d', '30d', '90d'] as const;
export type PublishedWithin = (typeof PUBLISHED_WITHIN)[number];

export const projectListQuerySchema = z.object({
  /** Type of help needed. */
  type: csvEnum(HELP_GROUPS),
  category: csvSlugs,
  priority: csvEnum(PRIORITIES),
  status: csvEnum(PUBLIC_PROJECT_STATUSES),
  published: z.enum(PUBLISHED_WITHIN).optional(),
  settlement: csvSlugs,
  q: search,
  sort: z.enum(PROJECT_SORTS).default('newest'),
  page,
  pageSize: pageSize(PAGE_SIZES.projects),
});
export type ProjectListQuery = z.output<typeof projectListQuerySchema>;

export const directoryQuerySchema = z
  .object({
    category: csvSlugs,
    group: csvEnum(HELP_GROUPS),
    priority: csvEnum(PRIORITIES),
    settlement: csvSlugs,
    condition: csvEnum(MATERIAL_CONDITIONS),
    /** Compared with the quantity that is still missing. */
    minQuantity: z.coerce.number().positive().optional(),
    maxQuantity: z.coerce.number().positive().optional(),
    q: search,
    page,
    pageSize: pageSize(PAGE_SIZES.directory),
  })
  .refine(
    (value) =>
      value.minQuantity === undefined ||
      value.maxQuantity === undefined ||
      value.minQuantity <= value.maxQuantity,
    { path: ['maxQuantity'], error: 'Najveća količina mora biti veća od najmanje.' },
  );
export type DirectoryQuery = z.output<typeof directoryQuerySchema>;

export const categoryQuerySchema = z.object({ type: csvEnum(REQUIREMENT_TYPES) });

export const pageQuerySchema = z.object({ page, pageSize: pageSize(PAGE_SIZES.directory) });
export type PageQuery = z.output<typeof pageQuerySchema>;

export const providerQuerySchema = z.object({
  type: csvEnum(HELP_GROUPS),
  q: search,
  page,
  pageSize: pageSize(PAGE_SIZES.directory),
});
export type ProviderQuery = z.output<typeof providerQuerySchema>;

/** Queues in the administration panel. */
export const PROJECT_FLAGS = ['changed', 'urgency', 'reported'] as const;
export type ProjectFlag = (typeof PROJECT_FLAGS)[number];

export const adminProjectQuerySchema = z.object({
  status: csvEnum(PROJECT_STATUSES),
  flag: z.enum(PROJECT_FLAGS).optional(),
  q: search,
  page,
  pageSize: pageSize(PAGE_SIZES.admin),
});
export type AdminProjectQuery = z.output<typeof adminProjectQuerySchema>;

export const adminUserQuerySchema = z.object({
  q: search,
  role: csvEnum(USER_ROLES),
  status: csvEnum(USER_STATUSES),
  page,
  pageSize: pageSize(PAGE_SIZES.admin),
});
export type AdminUserQuery = z.output<typeof adminUserQuerySchema>;

export const adminOrganizationQuerySchema = z.object({
  status: csvEnum(ORGANIZATION_STATUSES),
  page,
  pageSize: pageSize(PAGE_SIZES.admin),
});
export type AdminOrganizationQuery = z.output<typeof adminOrganizationQuerySchema>;

export const adminProviderQuerySchema = adminOrganizationQuerySchema.extend({ q: search });
export type AdminProviderQuery = z.output<typeof adminProviderQuerySchema>;

export const VISIT_PERIODS = ['24h', '7d', '30d', '90d'] as const;
export type VisitPeriod = (typeof VISIT_PERIODS)[number];

const visitFilters = {
  period: z.enum(VISIT_PERIODS).default('7d'),
  source: csvEnum(VISIT_SOURCES),
  device: csvEnum(VISIT_DEVICES),
  country: z
    .string()
    .regex(/^[a-z]{2}$/i)
    .transform((value) => value.toUpperCase())
    .optional(),
};
export const visitSummaryQuerySchema = z.object(visitFilters);
export type VisitSummaryQuery = z.output<typeof visitSummaryQuerySchema>;

export const visitListQuerySchema = z.object({
  ...visitFilters,
  page,
  pageSize: pageSize(PAGE_SIZES.admin),
});
export type VisitListQuery = z.output<typeof visitListQuerySchema>;

export const adminReportQuerySchema = z.object({
  status: csvEnum(REPORT_STATUSES),
  page,
  pageSize: pageSize(PAGE_SIZES.admin),
});
export type AdminReportQuery = z.output<typeof adminReportQuerySchema>;

export const auditLogQuerySchema = z.object({
  action: z.string().trim().max(80).optional(),
  entityId: idField.optional(),
  actorId: idField.optional(),
  page,
  pageSize: pageSize(PAGE_SIZES.admin),
});
export type AuditLogQuery = z.output<typeof auditLogQuerySchema>;
