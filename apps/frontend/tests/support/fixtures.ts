import type { ProjectDetail, PublicImage, PublicRequirement } from '@obnovimo/shared';

/** Made-up data for single components. Every test changes only what it is about. */

export const requirement = (changes: Partial<PublicRequirement> = {}): PublicRequirement => ({
  id: '00000000-0000-4000-8000-000000000001',
  type: 'MATERIAL',
  category: { slug: 'crep', name: 'Crep', group: 'MATERIAL' },
  title: 'Crep za krov',
  description: null,
  status: 'PARTIALLY_FULFILLED',
  priority: 'NORMAL',
  unit: 'PIECE',
  requiredQuantity: 1200,
  confirmedQuantity: 300,
  remainingQuantity: 900,
  material: { specifications: null, dimensions: null, condition: 'NEW_OR_REUSABLE' },
  service: null,
  safetyNote: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...changes,
});

export const image = (number: number, changes: Partial<PublicImage> = {}): PublicImage => ({
  id: `00000000-0000-4000-8000-00000000010${number}`,
  kind: 'BEFORE',
  alt: `Opis fotografije ${number}`,
  caption: null,
  width: 1600,
  height: 1200,
  isCover: false,
  beforeImageId: null,
  requirementId: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  ...changes,
});

export const project = (changes: Partial<ProjectDetail> = {}): ProjectDetail => ({
  id: '00000000-0000-4000-8000-000000000201',
  slug: 'obnova-krova-ab12c',
  title: 'Obnova krova',
  location: { settlement: 'Barič', settlementSlug: 'baric', area: 'blizu škole' },
  status: 'PUBLISHED',
  priority: 'NORMAL',
  publishedAt: '2026-12-01T10:00:00.000Z',
  lastActivityAt: '2026-12-01T10:00:00.000Z',
  completedAt: null,
  cover: null,
  progress: {
    materials: { total: 4, fulfilled: 1, partial: 1 },
    services: { total: 0, fulfilled: 0, partial: 0 },
  },
  outstandingCount: 3,
  description: 'Opis štete na krovu i prozorima porodične kuće.',
  damageDescription: null,
  assistanceSummary: null,
  completedWorkSummary: null,
  damageTypes: ['OTHER'],
  safetyAssessmentStatus: 'UNSURE',
  reviewedAt: '2026-12-01T10:00:00.000Z',
  damageVerification: { status: 'NOT_VERIFIED', verifiedAt: null, source: null },
  contact: {
    hasPublicPhone: true,
    displayName: 'Porodica Primer',
    preferredHours: null,
    preferredMethods: ['PHONE_CALL', 'VIBER'],
  },
  images: [],
  requirements: [],
  updates: [],
  ...changes,
});
