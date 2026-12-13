import { Injectable } from '@nestjs/common';
import type { OwnerProjectUpdate, Paginated, PublicProjectUpdate } from '@obnovimo/shared';
import { type PageQuery, projectUpdateSchema, type z } from '@obnovimo/shared/schemas';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import { pageOf, toPage } from '../common/http/pagination.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { ProjectAccessService } from './project-access.service.js';
import { PUBLIC_PROJECT, UPDATE_INCLUDE } from './project.includes.js';
import { toOwnerUpdate, toPublicUpdate } from './project.mapper.js';

type ProjectUpdateData = z.output<typeof projectUpdateSchema>;

/** The timeline of a project. Most entries are written by the system when something happens. */
@Injectable()
export class ProjectUpdatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
  ) {}

  async list(projectId: string, query: PageQuery): Promise<Paginated<PublicProjectUpdate>> {
    const where = { projectId, hiddenAt: null, project: PUBLIC_PROJECT };
    const [total, rows] = await Promise.all([
      this.prisma.projectUpdate.count({ where }),
      this.prisma.projectUpdate.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        include: UPDATE_INCLUDE,
        ...pageOf(query),
      }),
    ]);
    return toPage(rows.map(toPublicUpdate), total, query);
  }

  /** Works while the project is hidden, and includes entries that a moderator hid. */
  async listOwn(
    auth: AuthContext,
    projectId: string,
    query: PageQuery,
  ): Promise<Paginated<OwnerProjectUpdate>> {
    const project = await this.prisma.reconstructionProject.count({
      where: { id: projectId, ownerId: auth.userId },
    });
    if (project === 0) throw AppError.notFound('Projekat ne postoji.');

    const [total, rows] = await Promise.all([
      this.prisma.projectUpdate.count({ where: { projectId } }),
      this.prisma.projectUpdate.findMany({
        where: { projectId },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        include: UPDATE_INCLUDE,
        ...pageOf(query),
      }),
    ]);
    return toPage(rows.map(toOwnerUpdate), total, query);
  }

  async create(
    auth: AuthContext,
    projectId: string,
    data: ProjectUpdateData,
  ): Promise<PublicProjectUpdate> {
    const created = await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lockOwnEditable(tx, auth, projectId);
      if (!project.publishedAt) {
        throw AppError.conflict(
          'NOT_PUBLISHED',
          'Novosti možete da objavljujete tek kada projekat bude objavljen.',
        );
      }
      const update = await tx.projectUpdate.create({
        data: { projectId, type: 'FAMILY_UPDATE', title: data.title ?? null, body: data.body },
        include: UPDATE_INCLUDE,
      });
      await this.access.refresh(tx, project, { activity: true, content: true });
      return update;
    });
    return toPublicUpdate(created);
  }

  /** Entries about deliveries belong to the delivery; those disappear when it is withdrawn. */
  async delete(auth: AuthContext, projectId: string, updateId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const project = await this.access.lockOwnEditable(tx, auth, projectId);
      const { count } = await tx.projectUpdate.deleteMany({
        where: { id: updateId, projectId, type: { in: ['FAMILY_UPDATE', 'PHOTOS_ADDED'] } },
      });
      if (count === 0) throw AppError.notFound('Objava ne postoji.');
      await this.access.refresh(tx, project);
    });
  }
}
