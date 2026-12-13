import { Injectable } from '@nestjs/common';
import { LIMITS, type OwnerImage } from '@obnovimo/shared';
import {
  type OrderImagesInput,
  type updateImageSchema,
  type uploadImageSchema,
  type z,
} from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import type { ReconstructionProject } from '../generated/prisma/client.js';
import { ImageProcessor } from '../media/image-processor.js';
import { StorageService } from '../media/storage.service.js';
import { ProjectAccessService } from './project-access.service.js';
import { toOwnerImage } from './project.mapper.js';

type UploadData = z.output<typeof uploadImageSchema>;
type ImageData = z.output<typeof updateImageSchema>;

const HOUR = 60 * 60 * 1000;

/** Photographs added within this time appear as one entry in the timeline, not as ten. */
const SAME_BATCH = 6 * HOUR;

const ORDER = [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }];

@Injectable()
export class ProjectImagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
    private readonly processor: ImageProcessor,
    private readonly storage: StorageService,
  ) {}

  async upload(
    auth: AuthContext,
    projectId: string,
    file: Buffer,
    data: UploadData,
  ): Promise<OwnerImage> {
    // Cheap checks first, so that nobody can make the server decode photographs for nothing.
    await this.prisma.$transaction(async (tx) => {
      await this.access.lockOwnEditable(tx, auth, projectId);
      await this.assertRoomForOneMore(tx, projectId);
    });

    const processed = await this.processor.process(file);
    const storageKey = await this.storage.save(processed.files);

    try {
      const image = await this.prisma.$transaction(async (tx) => {
        const project = await this.access.lockOwnEditable(tx, auth, projectId);
        const lastPosition = await this.assertRoomForOneMore(tx, projectId);
        const created = await tx.projectImage.create({
          data: {
            projectId,
            storageKey,
            kind: data.kind,
            alt: data.alt ?? null,
            width: processed.width,
            height: processed.height,
            sortOrder: lastPosition + 1,
            updateId: await this.timelineEntry(tx, project, data.updateId),
          },
        });
        await this.ensureCover(tx, projectId);
        await this.access.refresh(tx, project, { content: true, activity: true });
        return tx.projectImage.findUniqueOrThrow({ where: { id: created.id } });
      });
      return toOwnerImage(image);
    } catch (error) {
      await this.storage.remove(storageKey);
      throw error;
    }
  }

  async update(
    auth: AuthContext,
    projectId: string,
    imageId: string,
    data: ImageData,
  ): Promise<OwnerImage> {
    const image = await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lockOwnEditable(tx, auth, projectId);
      await this.findOwn(tx, projectId, imageId);

      if (data.beforeImageId) {
        const before = await tx.projectImage.count({
          where: { id: data.beforeImageId, projectId, NOT: { id: imageId } },
        });
        if (before === 0) throw AppError.field('beforeImageId', 'Izaberite fotografiju sa liste.');
      }
      if (data.requirementId) {
        const requirement = await tx.requirement.count({
          where: { id: data.requirementId, projectId },
        });
        if (requirement === 0) throw AppError.field('requirementId', 'Izaberite potrebu sa liste.');
      }

      const updated = await tx.projectImage.update({
        where: { id: imageId },
        data: {
          kind: data.kind,
          alt: data.alt ?? null,
          caption: data.caption ?? null,
          // Only a photograph taken afterwards can be compared with an earlier one.
          beforeImageId: data.kind === 'BEFORE' ? null : (data.beforeImageId ?? null),
          requirementId: data.requirementId ?? null,
        },
      });
      await this.access.refresh(tx, project, { content: true });
      return updated;
    });
    return toOwnerImage(image);
  }

  async reorder(
    auth: AuthContext,
    projectId: string,
    { imageIds, coverImageId }: OrderImagesInput,
  ): Promise<OwnerImage[]> {
    const images = await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lockOwnEditable(tx, auth, projectId);
      const existing = await tx.projectImage.findMany({ where: { projectId } });

      const known = new Map(existing.map((image) => [image.id, image]));
      const isComplete =
        new Set(imageIds).size === known.size && imageIds.every((id) => known.has(id));
      const cover = coverImageId ? known.get(coverImageId) : undefined;
      if (!isComplete || (coverImageId && (!cover || cover.hiddenAt))) {
        throw AppError.conflict(
          'IMAGES_CHANGED',
          'Fotografije su u međuvremenu promenjene. Osvežite stranicu pa pokušajte ponovo.',
        );
      }

      for (const [sortOrder, id] of imageIds.entries()) {
        await tx.projectImage.update({ where: { id }, data: { sortOrder } });
      }
      if (coverImageId) await this.setCover(tx, projectId, coverImageId);
      await this.access.refresh(tx, project, { content: true });
      return tx.projectImage.findMany({ where: { projectId }, orderBy: ORDER });
    });
    return images.map(toOwnerImage);
  }

  async delete(auth: AuthContext, projectId: string, imageId: string): Promise<void> {
    const storageKey = await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lockOwnEditable(tx, auth, projectId);
      const image = await this.findOwn(tx, projectId, imageId);
      await tx.projectImage.delete({ where: { id: imageId } });

      await this.ensureCover(tx, projectId);
      // "Photographs added" makes no sense without any.
      await tx.projectUpdate.deleteMany({
        where: { projectId, type: 'PHOTOS_ADDED', images: { none: {} } },
      });
      await this.access.refresh(tx, project, { content: true });
      return image.storageKey;
    });
    await this.storage.remove(storageKey);
  }

  /** After the cover was removed or hidden, the next visible photograph takes its place. */
  async ensureCover(tx: Transaction, projectId: string): Promise<void> {
    const visible = { projectId, hiddenAt: null };
    if ((await tx.projectImage.count({ where: { ...visible, isCover: true } })) > 0) return;
    const next = await tx.projectImage.findFirst({ where: visible, orderBy: ORDER });
    if (next) await this.setCover(tx, projectId, next.id);
  }

  private async findOwn(tx: Transaction, projectId: string, imageId: string) {
    const image = await tx.projectImage.findFirst({ where: { id: imageId, projectId } });
    if (!image) throw AppError.notFound('Fotografija ne postoji.');
    return image;
  }

  /** Returns the position of the last photograph. */
  private async assertRoomForOneMore(tx: Transaction, projectId: string): Promise<number> {
    const { _count: count, _max: max } = await tx.projectImage.aggregate({
      where: { projectId },
      _count: true,
      _max: { sortOrder: true },
    });
    if (count >= LIMITS.imagesPerProject) {
      throw AppError.conflict(
        'TOO_MANY_IMAGES',
        `Projekat može imati najviše ${LIMITS.imagesPerProject} fotografija. Uklonite neku da biste dodali novu.`,
      );
    }
    return max.sortOrder ?? -1;
  }

  /** The index allows one cover per project, so the old one has to step down first. */
  private async setCover(tx: Transaction, projectId: string, imageId: string): Promise<void> {
    await tx.projectImage.updateMany({
      where: { projectId, isCover: true, NOT: { id: imageId } },
      data: { isCover: false },
    });
    await tx.projectImage.update({ where: { id: imageId }, data: { isCover: true } });
  }

  /** Which timeline entry a new photograph belongs to. None while the project isn't public. */
  private async timelineEntry(
    tx: Transaction,
    project: ReconstructionProject,
    updateId: string | undefined,
  ): Promise<string | null> {
    if (updateId) {
      const update = await tx.projectUpdate.count({
        where: { id: updateId, projectId: project.id, type: 'FAMILY_UPDATE' },
      });
      if (update === 0) throw AppError.field('updateId', 'Objava ne postoji.');
      return updateId;
    }
    if (!['PUBLISHED', 'IN_PROGRESS', 'COMPLETED'].includes(project.status)) return null;

    const recent = await tx.projectUpdate.findFirst({
      where: {
        projectId: project.id,
        type: 'PHOTOS_ADDED',
        createdAt: { gt: new Date(Date.now() - SAME_BATCH) },
      },
      select: { id: true },
    });
    if (recent) return recent.id;
    const created = await tx.projectUpdate.create({
      data: { projectId: project.id, type: 'PHOTOS_ADDED' },
    });
    return created.id;
  }
}
