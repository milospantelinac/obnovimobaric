import {
  formatQuantity,
  type MeasurementUnit,
  pluralForm,
  pluralize,
  PLURALS,
  type ProjectProgress,
  type RequirementType,
} from '@obnovimo/shared';

interface Need {
  type: RequirementType;
  remainingQuantity: number | null;
  unit: MeasurementUnit | null;
}

/** "još 4 komada" for materials. A service has no quantity, so nothing is invented for it. */
export function remainingText(need: Need): string | null {
  if (need.type !== 'MATERIAL' || need.remainingQuantity === null || need.unit === null)
    return null;
  return formatQuantity(need.remainingQuantity, need.unit);
}

/** "3 od 8 stavki", only for kinds of help that the project needs. */
export function progressLines(progress: ProjectProgress): {
  key: 'materials' | 'services';
  label: string;
  text: string;
  partial: number;
  done: number;
  total: number;
  /** For the boxes: arrived, started, still missing. */
  words: { done: string; partial: string; missing: string };
}[] {
  const { materials, services } = progress;
  return [
    {
      key: 'materials' as const,
      label: 'Materijal',
      text: `obezbeđeno ${materials.fulfilled} od ${materials.total} ${pluralForm(materials.total, PLURALS.material)}${materials.partial > 0 ? `, delimično ${materials.partial}` : ''}`,
      partial: materials.partial,
      done: materials.fulfilled,
      total: materials.total,
      words: { done: 'obezbeđeno', partial: 'delimično', missing: 'nedostaje' },
    },
    {
      key: 'services' as const,
      label: 'Radovi',
      text: `završeno ${services.fulfilled} od ${services.total} ${pluralForm(services.total, PLURALS.service)}${services.partial > 0 ? `, započeto ${services.partial}` : ''}`,
      partial: services.partial,
      done: services.fulfilled,
      total: services.total,
      words: { done: 'završeno', partial: 'započeto', missing: 'nije započeto' },
    },
  ].filter((line) => line.total > 0);
}

/** For a finished house, where "2 od 4" would sound as if something were still missing. */
export function arrivedLines({ materials, services }: ProjectProgress): {
  label: string;
  text: string;
}[] {
  return [
    { label: 'Materijal', count: materials, forms: PLURALS.material },
    { label: 'Radovi', count: services, forms: PLURALS.service },
  ]
    .map(({ label, count, forms }) => ({ label, total: count.fulfilled + count.partial, forms }))
    .filter(({ total }) => total > 0)
    .map(({ label, total, forms }) => ({ label, text: pluralize(total, forms) }));
}
