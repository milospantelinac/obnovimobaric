import type { OwnProvider, ProviderCard } from '@obnovimo/shared';
import type { HelpProvider, Prisma } from '../generated/prisma/client.js';

export const PUBLIC_PROVIDER = {
  status: 'PUBLISHED',
  isActive: true,
  owner: { status: 'ACTIVE' },
} satisfies Prisma.HelpProviderWhereInput;

/** The phone number isn't here on purpose. Visitors get it only when they ask for it. */
export function toProviderCard(row: HelpProvider): ProviderCard {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    assistanceTypes: row.assistanceTypes,
    description: row.description,
    area: row.area,
    contactHours: row.contactHours,
    contactMethods: row.contactMethods,
  };
}

export function toOwnProvider(row: HelpProvider): OwnProvider {
  return {
    ...toProviderCard(row),
    phone: row.phone,
    isActive: row.isActive,
    status: row.status,
    reviewNote: row.reviewNote,
  };
}
