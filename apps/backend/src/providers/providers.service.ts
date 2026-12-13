import { Injectable } from '@nestjs/common';
import {
  CONSENT_DOCUMENTS,
  formatPhone,
  HELP_GROUP_LABELS,
  normalizeForSearch,
  type OwnProvider,
  type Paginated,
  type ProviderCard,
  type RevealedContact,
} from '@obnovimo/shared';
import type { ProviderData, ProviderQuery } from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { pageOf, toPage } from '../common/http/pagination.js';
import { searchWords } from '../common/http/search.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import type { HelpProvider, Prisma } from '../generated/prisma/client.js';
import { PUBLIC_PROVIDER, toOwnProvider, toProviderCard } from './provider.mapper.js';

/**
 * Companies and people who offer material, work or transport. Families that can't or don't want to
 * publish a project find them here and call. Reviewed before anybody sees them.
 */
@Injectable()
export class ProvidersService {
  constructor(private readonly prisma: PrismaService) {}

  /** By name. Nobody can buy or earn a better place. */
  async list(query: ProviderQuery): Promise<Paginated<ProviderCard>> {
    const where: Prisma.HelpProviderWhereInput = {
      ...PUBLIC_PROVIDER,
      ...(query.type?.length ? { assistanceTypes: { hasSome: query.type } } : {}),
      AND: searchWords(query.q).map((word) => ({ searchText: { contains: word } })),
    };
    const [total, rows] = await Promise.all([
      this.prisma.helpProvider.count({ where }),
      this.prisma.helpProvider.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        ...pageOf(query),
      }),
    ]);
    return toPage(rows.map(toProviderCard), total, query);
  }

  async getPublic(id: string): Promise<ProviderCard> {
    return toProviderCard(await this.findPublic(id));
  }

  async reveal(id: string): Promise<RevealedContact> {
    const row = await this.findPublic(id);
    return {
      displayName: row.name,
      phone: row.phone,
      phoneDisplay: formatPhone(row.phone),
      preferredHours: row.contactHours,
      preferredMethods: row.contactMethods,
    };
  }

  async getOwn(auth: AuthContext): Promise<OwnProvider> {
    const row = await this.prisma.helpProvider.findUnique({ where: { ownerId: auth.userId } });
    if (!row) throw AppError.notFound('Još niste objavili šta nudite.');
    return toOwnProvider(row);
  }

  async save(auth: AuthContext, data: ProviderData): Promise<OwnProvider> {
    if (auth.roles.includes('ADMIN')) {
      throw AppError.forbidden('Administratorski nalog ne može da nudi pomoć.');
    }
    const kinds = data.assistanceTypes.map((type) => HELP_GROUP_LABELS[type]);
    const values = {
      kind: data.kind,
      name: data.name,
      assistanceTypes: data.assistanceTypes,
      description: data.description,
      area: data.area,
      phone: data.phone,
      contactHours: data.contactHours ?? null,
      contactMethods: data.contactMethods,
      searchText: normalizeForSearch([data.name, data.description, data.area, ...kinds].join(' ')),
    };
    const saved = await this.prisma.$transaction(async (tx) => {
      const current = await tx.helpProvider.findUnique({ where: { ownerId: auth.userId } });
      const row = current
        ? await tx.helpProvider.update({
            where: { id: current.id },
            data: {
              ...values,
              ...(hasNewPublicContent(current, values)
                ? { status: 'PENDING_REVIEW', reviewNote: null }
                : {}),
            },
          })
        : await tx.helpProvider.create({ data: { ...values, ownerId: auth.userId } });

      if (!auth.roles.includes('PROVIDER')) {
        await tx.user.update({
          where: { id: auth.userId },
          data: { roles: { push: 'PROVIDER' } },
        });
      }
      const consent = { userId: auth.userId, type: 'PUBLIC_PROVIDER' as const };
      if ((await tx.consentRecord.count({ where: { ...consent, withdrawnAt: null } })) === 0) {
        await tx.consentRecord.create({
          data: { ...consent, version: CONSENT_DOCUMENTS.PUBLIC_PROVIDER.version },
        });
      }
      return row;
    });
    return toOwnProvider(saved);
  }

  /** A break, and the way back. No new review, because the text stays the same. */
  async setActive(auth: AuthContext, isActive: boolean): Promise<OwnProvider> {
    const { id } = await this.getOwn(auth);
    const updated = await this.prisma.helpProvider.update({ where: { id }, data: { isActive } });
    return toOwnProvider(updated);
  }

  /** Withdraws the consent, so the name and the number go at once. */
  async remove(auth: AuthContext): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.helpProvider.deleteMany({ where: { ownerId: auth.userId } }),
      this.prisma.consentRecord.updateMany({
        where: { userId: auth.userId, type: 'PUBLIC_PROVIDER', withdrawnAt: null },
        data: { withdrawnAt: new Date() },
      }),
    ]);
  }

  private async findPublic(id: string): Promise<HelpProvider> {
    const row = await this.prisma.helpProvider.findFirst({ where: { ...PUBLIC_PROVIDER, id } });
    if (!row) throw AppError.notFound('Ova ponuda pomoći više nije na spisku.');
    return row;
  }
}

const REVIEWED_FIELDS = ['kind', 'name', 'description', 'area', 'phone', 'contactHours'] as const;

/** What was approved must not quietly become something else. */
function hasNewPublicContent(
  current: HelpProvider,
  next: Pick<HelpProvider, (typeof REVIEWED_FIELDS)[number]>,
): boolean {
  return REVIEWED_FIELDS.some((field) => current[field] !== next[field]);
}
