import { Injectable } from '@nestjs/common';
import { CONSENT_DOCUMENTS, formatPhone, type RevealedContact } from '@obnovimo/shared';
import type { ProjectContactData } from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import { ProjectAccessService } from './project-access.service.js';
import { ACTIVE_PROJECT } from './project.includes.js';

/**
 * Public contact details and the consent behind them.
 *
 * The number is in ProjectContact only while there is an active consent. Withdrawing the consent
 * deletes it from there, so no cache, export or forgotten query can still show it.
 */
@Injectable()
export class ProjectContactService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
  ) {}

  async update(auth: AuthContext, projectId: string, data: ProjectContactData): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lockOwnEditable(tx, auth, projectId);
      await this.write(tx, auth.userId, projectId, data);
      await this.access.refresh(tx, project, { content: true });
    });
  }

  async write(
    tx: Transaction,
    userId: string,
    projectId: string,
    data: ProjectContactData,
  ): Promise<void> {
    const existing = await tx.projectContact.findUnique({ where: { projectId } });
    const phone = data.publishPhone ? (data.phone ?? null) : null;
    const isSameConsent = phone !== null && existing?.phone === phone;

    if (!isSameConsent) {
      await this.withdrawConsent(tx, projectId);
      if (phone !== null) {
        await tx.consentRecord.create({
          data: {
            userId,
            projectId,
            type: 'PUBLIC_PHONE',
            version: CONSENT_DOCUMENTS.PUBLIC_PHONE.version,
          },
        });
      }
    }

    const values = {
      displayName: data.displayName,
      phone,
      isPublic: phone !== null,
      consentedAt: phone === null ? null : isSameConsent ? existing.consentedAt : new Date(),
      preferredHours: data.preferredHours ?? null,
      preferredMethods: data.preferredMethods,
    };
    await tx.projectContact.upsert({
      where: { projectId },
      create: { projectId, ...values },
      update: values,
    });

    // The private copy, so that nobody has to type the number again.
    if (data.phone) {
      await tx.familyProfile.upsert({
        where: { userId },
        create: { userId, phone: data.phone, contactHours: data.preferredHours ?? null },
        update: { phone: data.phone },
      });
    }
  }

  async withdraw(auth: AuthContext, projectId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Allowed in every status: withdrawing consent must always be possible.
      await this.access.lockOwn(tx, auth, projectId);
      await this.removePhone(tx, projectId);
    });
  }

  async removePhone(tx: Transaction, projectId: string): Promise<void> {
    await this.withdrawConsent(tx, projectId);
    await tx.projectContact.updateMany({
      where: { projectId },
      data: { phone: null, isPublic: false, consentedAt: null },
    });
  }

  /** The only query in the application that reads a phone number for a visitor. */
  async reveal(projectId: string): Promise<RevealedContact> {
    const contact = await this.prisma.projectContact.findFirst({
      where: {
        projectId,
        isPublic: true,
        project: {
          ...ACTIVE_PROJECT,
          consents: { some: { type: 'PUBLIC_PHONE', withdrawnAt: null } },
        },
      },
    });
    if (!contact?.phone) {
      throw AppError.notFound('Porodica trenutno ne prikazuje broj telefona.');
    }
    return {
      displayName: contact.displayName,
      phone: contact.phone,
      phoneDisplay: formatPhone(contact.phone),
      preferredHours: contact.preferredHours,
      preferredMethods: contact.preferredMethods,
    };
  }

  private async withdrawConsent(tx: Transaction, projectId: string): Promise<void> {
    await tx.consentRecord.updateMany({
      where: { projectId, type: 'PUBLIC_PHONE', withdrawnAt: null },
      data: { withdrawnAt: new Date() },
    });
  }
}
