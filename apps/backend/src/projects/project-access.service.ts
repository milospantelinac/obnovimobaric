import { Injectable } from '@nestjs/common';
import { isEditable, normalizeForSearch } from '@obnovimo/shared';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import type { Transaction } from '../common/prisma/prisma.service.js';
import type { ReconstructionProject } from '../generated/prisma/client.js';

/**
 * Finding and locking projects on behalf of their owner. Ownership is part of the query, so somebody
 * else's project can't be told apart from one that doesn't exist.
 *
 * Every change to a project, its needs, offers or deliveries starts by locking the project row. One
 * lock, always the same one, means that two requests can neither overtake each other nor deadlock.
 */
@Injectable()
export class ProjectAccessService {
  async lockOwn(
    tx: Transaction,
    auth: AuthContext,
    projectId: string,
  ): Promise<ReconstructionProject> {
    const [locked] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "ReconstructionProject"
      WHERE id = ${projectId}::uuid AND "ownerId" = ${auth.userId}::uuid
      FOR NO KEY UPDATE`;
    if (!locked) throw AppError.notFound('Projekat ne postoji.');
    return tx.reconstructionProject.findUniqueOrThrow({ where: { id: projectId } });
  }

  /** For administrators and for visitors' offers, where ownership doesn't matter. */
  async lock(tx: Transaction, projectId: string): Promise<ReconstructionProject> {
    const [locked] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "ReconstructionProject" WHERE id = ${projectId}::uuid FOR NO KEY UPDATE`;
    if (!locked) throw AppError.notFound('Projekat ne postoji.');
    return tx.reconstructionProject.findUniqueOrThrow({ where: { id: projectId } });
  }

  async lockOwnEditable(
    tx: Transaction,
    auth: AuthContext,
    projectId: string,
  ): Promise<ReconstructionProject> {
    const project = await this.lockOwn(tx, auth, projectId);
    this.assertEditable(project);
    return project;
  }

  assertEditable(project: Pick<ReconstructionProject, 'status'>): void {
    if (isEditable(project.status)) return;
    throw AppError.conflict(
      'NOT_EDITABLE',
      project.status === 'PENDING_REVIEW'
        ? 'Projekat je na pregledu. Ako želite nešto da izmenite, prvo ga vratite u pripremu.'
        : 'Ovaj projekat više ne može da se menja.',
    );
  }

  /**
   * Brings derived columns up to date after a change.
   *
   * - `activity`: something happened that visitors care about
   * - `content`: the owner changed public content, which a moderator should look at again
   */
  async refresh(
    tx: Transaction,
    project: Pick<ReconstructionProject, 'id' | 'status' | 'reviewedAt'>,
    { activity = false, content = false }: { activity?: boolean; content?: boolean } = {},
  ): Promise<void> {
    const top = await tx.requirement.findFirst({
      where: { projectId: project.id, status: { in: ['OPEN', 'PARTIALLY_FULFILLED'] } },
      orderBy: { priority: 'desc' },
      select: { priority: true },
    });
    const now = new Date();
    await tx.reconstructionProject.update({
      where: { id: project.id },
      data: {
        priority: top?.priority ?? 'NORMAL',
        ...(activity ? { lastActivityAt: now } : {}),
        ...(content && project.reviewedAt ? { contentChangedAt: now } : {}),
      },
    });
  }
}

export function projectSearchText(project: {
  title: string;
  description: string;
  damageDescription?: string | null;
  assistanceSummary?: string | null;
  approximateLocation?: string | null;
  settlementName: string;
}): string {
  return normalizeForSearch(
    [
      project.title,
      project.settlementName,
      project.approximateLocation,
      project.description,
      project.damageDescription,
      project.assistanceSummary,
    ]
      .filter(Boolean)
      .join(' '),
  );
}
