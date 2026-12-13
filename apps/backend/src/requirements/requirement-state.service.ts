import { Injectable } from '@nestjs/common';
import type { RequirementStatus } from '@obnovimo/shared';
import { AppError } from '../common/errors/app-error.js';
import type { AuthContext } from '../common/http/decorators.js';
import type { Transaction } from '../common/prisma/prisma.service.js';
import { Prisma, type ReconstructionProject } from '../generated/prisma/client.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import {
  OWNER_REQUIREMENT_INCLUDE,
  type OwnerRequirementRow,
} from '../projects/project.includes.js';

interface LockedRequirement {
  project: ReconstructionProject;
  requirement: OwnerRequirementRow;
}

@Injectable()
export class RequirementStateService {
  constructor(private readonly access: ProjectAccessService) {}

  /** Finds a need that belongs to this owner and locks its project. */
  async lockOwn(
    tx: Transaction,
    auth: AuthContext,
    requirementId: string,
  ): Promise<LockedRequirement> {
    const notFound = AppError.notFound('Potreba ne postoji.');
    const found = await tx.requirement.findFirst({
      where: { id: requirementId, project: { ownerId: auth.userId } },
      select: { projectId: true },
    });
    if (!found) throw notFound;

    const project = await this.access.lockOwn(tx, auth, found.projectId);
    // Read only now: it may have changed while we were waiting for the lock.
    const requirement = await tx.requirement.findUnique({
      where: { id: requirementId },
      include: OWNER_REQUIREMENT_INCLUDE,
    });
    if (!requirement) throw notFound;
    return { project, requirement };
  }

  /**
   * Derives the confirmed quantity and the status from confirmed contributions. This is the only
   * code that writes them, and it always starts from the records, never from the previous total.
   */
  async recalculate(
    tx: Transaction,
    requirementId: string,
    { reopen = false }: { reopen?: boolean } = {},
  ): Promise<OwnerRequirementRow> {
    const requirement = await tx.requirement.findUniqueOrThrow({ where: { id: requirementId } });
    const contributions = await tx.contribution.findMany({
      where: { requirementId, status: 'CONFIRMED' },
      select: { quantity: true, completesRequirement: true },
    });

    const confirmedQuantity = contributions.reduce(
      (sum, { quantity }) => sum.plus(quantity ?? 0),
      new Prisma.Decimal(0),
    );
    const isFulfilled = requirement.requiredQuantity
      ? confirmedQuantity.gte(requirement.requiredQuantity)
      : contributions.some(({ completesRequirement }) => completesRequirement);

    let status: RequirementStatus = 'OPEN';
    if (requirement.status === 'CANCELLED' && !reopen) status = 'CANCELLED';
    else if (isFulfilled) status = 'FULFILLED';
    else if (contributions.length > 0) status = 'PARTIALLY_FULFILLED';

    return tx.requirement.update({
      where: { id: requirementId },
      data: {
        confirmedQuantity,
        status,
        fulfilledAt: status === 'FULFILLED' ? (requirement.fulfilledAt ?? new Date()) : null,
      },
      include: OWNER_REQUIREMENT_INCLUDE,
    });
  }
}
