import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  CONSENT_DOCUMENTS,
  type OrganizationCard,
  type OwnOrganization,
  type Paginated,
  type PublicOrganization,
  slugify,
} from '@obnovimo/shared';
import type { OrganizationData, PageQuery } from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { pageOf, toPage } from '../common/http/pagination.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import type { Organization } from '../generated/prisma/client.js';
import { ImageProcessor } from '../media/image-processor.js';
import { StorageService } from '../media/storage.service.js';
import {
  ORGANIZATION_CARD_INCLUDE,
  ORGANIZATION_DETAIL_INCLUDE,
  PUBLIC_ORGANIZATION,
  toOrganizationCard,
  toOwnOrganization,
  toPublicOrganization,
} from './organization.mapper.js';

const LOGO_MIN_SIDE = 100;

/**
 * Optional profiles of companies and organizations that help. Reviewed before they become public, so
 * that the platform doesn't turn into a place for advertising.
 */
@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly processor: ImageProcessor,
    private readonly storage: StorageService,
  ) {}

  /** Only those that agreed to be named, by name. Nobody is ranked by how much they gave. */
  async listRecognized(query: PageQuery): Promise<Paginated<OrganizationCard>> {
    const where = { ...PUBLIC_ORGANIZATION, recognitionConsent: true };
    const [total, rows] = await Promise.all([
      this.prisma.organization.count({ where }),
      this.prisma.organization.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        include: ORGANIZATION_CARD_INCLUDE,
        ...pageOf(query),
      }),
    ]);
    return toPage(rows.map(toOrganizationCard), total, query);
  }

  async getPublic(slug: string): Promise<PublicOrganization> {
    const row = await this.prisma.organization.findFirst({
      where: { ...PUBLIC_ORGANIZATION, slug },
      include: ORGANIZATION_DETAIL_INCLUDE,
    });
    if (!row) throw AppError.notFound('Organizacija ne postoji.');
    return toPublicOrganization(row);
  }

  /** The logo of a public organization, or the owner's and administrators' view of one in review. */
  async logoKey(slug: string, auth: AuthContext | null): Promise<string> {
    const row = await this.prisma.organization.findFirst({
      where: {
        slug,
        ...(auth?.roles.includes('ADMIN')
          ? {}
          : { OR: [PUBLIC_ORGANIZATION, ...(auth ? [{ ownerId: auth.userId }] : [])] }),
      },
      select: { logoKey: true },
    });
    if (!row?.logoKey) throw AppError.notFound('Logotip ne postoji.');
    return row.logoKey;
  }

  async getOwn(auth: AuthContext): Promise<OwnOrganization> {
    return toOwnOrganization(await this.findOwn(this.prisma, auth));
  }

  async save(auth: AuthContext, data: OrganizationData): Promise<OwnOrganization> {
    if (auth.roles.includes('ADMIN')) {
      throw AppError.forbidden('Administratorski nalog ne može da ima profil organizacije.');
    }
    const saved = await this.prisma.$transaction(async (tx) => {
      const current = await tx.organization.findUnique({ where: { ownerId: auth.userId } });
      const values = {
        name: data.name,
        website: data.website ?? null,
        businessActivity: data.businessActivity,
        description: data.description ?? null,
        assistanceTypes: data.assistanceTypes,
        contactPhone: data.contactPhone ?? null,
        contactEmail: data.contactEmail ?? null,
        contactPublic: data.contactPublic,
        recognitionConsent: data.recognitionConsent,
      };

      const organization = current
        ? await tx.organization.update({
            where: { id: current.id },
            data: {
              ...values,
              ...(hasNewPublicContent(current, values)
                ? { status: 'PENDING_REVIEW', reviewNote: null }
                : {}),
            },
          })
        : await tx.organization.create({
            data: { ...values, ownerId: auth.userId, slug: await this.freeSlug(tx, data.name) },
          });

      if (!auth.roles.includes('ORGANIZATION')) {
        await tx.user.update({
          where: { id: auth.userId },
          data: { roles: { push: 'ORGANIZATION' } },
        });
      }
      await this.recordRecognitionConsent(tx, auth.userId, data.recognitionConsent);
      return organization;
    });
    return toOwnOrganization(saved);
  }

  async saveLogo(auth: AuthContext, file: Buffer): Promise<OwnOrganization> {
    const organization = await this.findOwn(this.prisma, auth);
    const processed = await this.processor.process(file, LOGO_MIN_SIDE);
    const logoKey = await this.storage.save(processed.files);
    try {
      const updated = await this.prisma.organization.update({
        where: { id: organization.id },
        data: { logoKey, status: 'PENDING_REVIEW', reviewNote: null },
      });
      if (organization.logoKey) await this.storage.remove(organization.logoKey);
      return toOwnOrganization(updated);
    } catch (error) {
      await this.storage.remove(logoKey);
      throw error;
    }
  }

  async deleteLogo(auth: AuthContext): Promise<OwnOrganization> {
    const organization = await this.findOwn(this.prisma, auth);
    const updated = await this.prisma.organization.update({
      where: { id: organization.id },
      data: { logoKey: null },
    });
    if (organization.logoKey) await this.storage.remove(organization.logoKey);
    return toOwnOrganization(updated);
  }

  private async findOwn(tx: Transaction, auth: AuthContext): Promise<Organization> {
    const organization = await tx.organization.findUnique({ where: { ownerId: auth.userId } });
    if (!organization) throw AppError.notFound('Još niste napravili profil organizacije.');
    return organization;
  }

  private async freeSlug(tx: Transaction, name: string): Promise<string> {
    const slug = slugify(name) || 'organizacija';
    if ((await tx.organization.count({ where: { slug } })) === 0) return slug;
    return `${slug}-${randomBytes(3).toString('hex')}`;
  }

  private async recordRecognitionConsent(
    tx: Transaction,
    userId: string,
    consent: boolean,
  ): Promise<void> {
    const where = { userId, type: 'PUBLIC_RECOGNITION' as const, withdrawnAt: null };
    const active = await tx.consentRecord.count({ where });
    if (consent && active === 0) {
      await tx.consentRecord.create({
        data: {
          userId,
          type: 'PUBLIC_RECOGNITION',
          version: CONSENT_DOCUMENTS.PUBLIC_RECOGNITION.version,
        },
      });
    } else if (!consent && active > 0) {
      await tx.consentRecord.updateMany({ where, data: { withdrawnAt: new Date() } });
    }
  }
}

const REVIEWED_FIELDS = [
  'name',
  'website',
  'businessActivity',
  'description',
  'contactPhone',
  'contactEmail',
] as const;

/**
 * A profile that was approved must not quietly become something else. Switches, such as hiding the
 * contact, work without a new review.
 */
function hasNewPublicContent(
  current: Organization,
  next: Pick<Organization, (typeof REVIEWED_FIELDS)[number]>,
): boolean {
  return REVIEWED_FIELDS.some((field) => current[field] !== next[field]);
}
