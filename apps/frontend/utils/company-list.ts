import type { DirectoryRequirement } from '@obnovimo/shared';
import { cardLocation } from './project-card';

/** One line of the list for companies: only what the page shows, because all of them are sent. */
export type CompanyNeed = ReturnType<typeof toCompanyNeed>;

export interface CompanyGroup {
  key: string;
  title: string;
  /** The address of the house, when the list is arranged by houses. */
  to: string | null;
  needs: CompanyNeed[];
}

export function toCompanyNeed(need: DirectoryRequirement) {
  return {
    id: need.id,
    type: need.type,
    category: need.category.name,
    categorySlug: need.category.slug,
    title: need.title,
    details: [
      need.material?.dimensions,
      need.material?.specifications,
      need.service?.estimatedScope,
      need.description,
    ]
      .filter(Boolean)
      .join(' · '),
    priority: need.priority,
    unit: need.unit,
    remainingQuantity: need.remainingQuantity,
    arrangement: need.arrangement,
    arrangedQuantity: need.arrangedQuantity,
    slug: need.project.slug,
    project: need.project.title,
    place: cardLocation(need.project.location),
  };
}

/** By kind of help, or by house. The order inside is the one that the API gave. */
export function groupNeeds(needs: CompanyNeed[], by: 'vrsta' | 'kuca'): CompanyGroup[] {
  const groups = new Map<string, CompanyGroup>();
  for (const need of needs) {
    const key = by === 'kuca' ? need.slug : `${need.type}:${need.categorySlug}`;
    const group = groups.get(key) ?? {
      key,
      title: by === 'kuca' ? `${need.project}, ${need.place}` : need.category,
      to: by === 'kuca' ? `/projekti/${need.slug}` : null,
      needs: [],
    };
    group.needs.push(need);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** What a company would bring if it took over the whole need: without the part already agreed. */
export function missingQuantity(need: CompanyNeed): number | null {
  if (need.remainingQuantity === null) return null;
  return need.remainingQuantity - (need.arrangedQuantity ?? 0);
}
