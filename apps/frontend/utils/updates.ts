import { PROJECT_UPDATE_TYPE_LABELS, type PublicProjectUpdate } from '@obnovimo/shared';

/** "Stigao je materijal: Crep". News from the family keeps the title that the family gave it. */
export function updateHeading({
  type,
  title,
}: Pick<PublicProjectUpdate, 'type' | 'title'>): string {
  const label = PROJECT_UPDATE_TYPE_LABELS[type];
  if (!title) return label;
  return type === 'FAMILY_UPDATE' ? title : `${label}: ${title}`;
}
