import type { RequirementStatus, RequirementType } from './enums.js';

export interface RequirementProgressInput {
  type: RequirementType;
  status: RequirementStatus;
}

export interface FulfilmentCount {
  fulfilled: number;
  /** Started, but not finished. */
  partial: number;
  total: number;
}

export interface ProjectProgress {
  materials: FulfilmentCount;
  services: FulfilmentCount;
}

/**
 * Counts needs instead of inventing one percentage: four windows and 850 roof tiles have no common
 * measure, and averaging them would claim something nobody measured.
 */
export function projectProgress(requirements: RequirementProgressInput[]): ProjectProgress {
  return {
    materials: countFulfilment(requirements, 'MATERIAL'),
    services: countFulfilment(requirements, 'SERVICE'),
  };
}

function countFulfilment(
  requirements: RequirementProgressInput[],
  type: RequirementType,
): FulfilmentCount {
  const relevant = requirements.filter(
    (requirement) => requirement.type === type && requirement.status !== 'CANCELLED',
  );
  return {
    fulfilled: relevant.filter((requirement) => requirement.status === 'FULFILLED').length,
    partial: relevant.filter((requirement) => requirement.status === 'PARTIALLY_FULFILLED').length,
    total: relevant.length,
  };
}

/** One requirement does have a measure: its own quantity. Rounded down, so 99.6% is never "done". */
export function quantityPercent(confirmed: number, required: number): number {
  if (required <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((confirmed / required) * 100)));
}
