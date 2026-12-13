import { Injectable } from '@nestjs/common';
import type { AuditLogEntry, Paginated } from '@obnovimo/shared';
import type { AuditLogQuery } from '@obnovimo/shared/schemas';
import type { AuthContext } from '../common/http/decorators.js';
import { pageOf, toPage } from '../common/http/pagination.js';
import { currentRequestId } from '../common/http/request-context.js';
import { PrismaService, type Transaction } from '../common/prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

interface AuditEntity {
  type: 'Project' | 'User' | 'Organization' | 'Provider' | 'Category' | 'Report' | 'Notification';
  id?: string;
}

type Subject = Pick<AuditLogEntry, 'subject' | 'projectId'>;

/**
 * Who did what, and when. Written in the same transaction as the action, so one never exists without
 * the other. The database refuses to change or delete entries.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * `metadata` may name fields, statuses and decisions. It must never repeat text that was removed or
   * anybody's personal data, because nothing can be taken out of this table again.
   */
  async record(
    tx: Transaction,
    actor: AuthContext,
    action: string,
    entity: AuditEntity,
    metadata?: Prisma.InputJsonObject,
  ): Promise<void> {
    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action,
        entityType: entity.type,
        entityId: entity.id ?? null,
        requestId: currentRequestId() ?? null,
        ...(metadata ? { metadata } : {}),
      },
    });
  }

  async list(query: AuditLogQuery): Promise<Paginated<AuditLogEntry>> {
    const where: Prisma.AuditLogWhereInput = {
      ...(query.action ? { action: query.action } : {}),
      ...(query.entityId ? { entityId: query.entityId } : {}),
      ...(query.actorId ? { actorId: query.actorId } : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...pageOf(query),
      }),
    ]);

    const actorIds = rows.flatMap(({ actorId }) => (actorId ? [actorId] : []));
    const [actors, subjects] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, displayName: true },
      }),
      this.subjectsOf(rows),
    ]);
    const names = new Map(actors.map(({ id, displayName }) => [id, displayName]));

    return toPage(
      rows.map((row) => ({
        id: row.id.toString(),
        action: row.action,
        actor: row.actorId ? (names.get(row.actorId) ?? 'Obrisan nalog') : null,
        entityType: row.entityType,
        entityId: row.entityId,
        ...(subjects.get(row.entityId ?? '') ?? { subject: null, projectId: null }),
        metadata: row.metadata as Record<string, unknown> | null,
        requestId: row.requestId,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      query,
    );
  }

  /**
   * Looked up whenever the log is read and never written into it. That way a name that was removed
   * from the site, or that belonged to a deleted account, doesn't live on here.
   */
  private async subjectsOf(
    rows: { entityType: string; entityId: string | null }[],
  ): Promise<Map<string, Subject>> {
    const idOf = (type: AuditEntity['type']): { id: { in: string[] } } => ({
      id: {
        in: rows.flatMap(({ entityType, entityId }) =>
          entityType === type && entityId ? [entityId] : [],
        ),
      },
    });
    const project = { select: { id: true, title: true } } as const;
    const name = { select: { id: true, name: true } } as const;
    const [projects, users, organizations, providers, categories, reports] = await Promise.all([
      this.prisma.reconstructionProject.findMany({ where: idOf('Project'), ...project }),
      this.prisma.user.findMany({
        where: idOf('User'),
        select: { id: true, displayName: true },
      }),
      this.prisma.organization.findMany({ where: idOf('Organization'), ...name }),
      this.prisma.helpProvider.findMany({ where: idOf('Provider'), ...name }),
      this.prisma.requirementCategory.findMany({ where: idOf('Category'), ...name }),
      this.prisma.abuseReport.findMany({
        where: idOf('Report'),
        select: { id: true, project, organization: name, provider: name },
      }),
    ]);
    return new Map<string, Subject>([
      ...projects.map(({ id, title }) => [id, { subject: title, projectId: id }] as const),
      ...users.map(
        ({ id, displayName }) => [id, { subject: displayName, projectId: null }] as const,
      ),
      ...[...organizations, ...providers, ...categories].map(
        (row) => [row.id, { subject: row.name, projectId: null }] as const,
      ),
      ...reports.map(
        (report) =>
          [
            report.id,
            {
              subject:
                report.project?.title ?? report.organization?.name ?? report.provider?.name ?? null,
              projectId: report.project?.id ?? null,
            },
          ] as const,
      ),
    ]);
  }
}
