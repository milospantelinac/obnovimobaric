import {
  type CategoryInfo,
  HELP_GROUP_LABELS,
  HELP_GROUPS,
  type HelpGroup,
  type InitiativeInfo,
} from '@obnovimo/shared';
import type { LocationQuery } from 'vue-router';
import type { SelectGroup, SelectOption } from '~/types/ui';
import type { Query } from '~/services/http';

/** Filters live only in the address, so every list can be shared, bookmarked and opened again. */
export function readFilters<Key extends string>(
  query: LocationQuery,
  keys: readonly Key[],
): Record<Key, string> {
  return Object.fromEntries(
    keys.map((key) => {
      const value = query[key];
      // Without JavaScript a form sends "type=a&type=b" instead of "type=a,b".
      return [key, (Array.isArray(value) ? value : [value]).filter(Boolean).join(',')];
    }),
  ) as Record<Key, string>;
}

export function splitFilter(value: string): string[] {
  return value.split(',').filter(Boolean);
}

/** Unknown or broken filters in a shared link must not turn the page into an error. */
export function apiQuery(filters: Record<string, string>, query: LocationQuery): Query {
  const page = Number(firstQueryValue(query.page));
  return { ...filters, page: Number.isInteger(page) && page > 1 ? page : undefined };
}

export const PRIORITY_OPTIONS: SelectOption[] = [
  { value: 'urgent', label: 'Hitno' },
  { value: 'urgent,high', label: 'Hitno i važno' },
];

export const PROJECT_STATUS_OPTIONS: SelectOption[] = [
  { value: 'published,in_progress', label: 'Pomoć je još potrebna' },
  { value: 'published', label: 'Obnova još nije počela' },
  { value: 'in_progress', label: 'Obnova u toku' },
  { value: 'completed', label: 'Obnova završena' },
];

export const PUBLISHED_OPTIONS: SelectOption[] = [
  { value: '7d', label: 'Poslednjih 7 dana' },
  { value: '30d', label: 'Poslednjih 30 dana' },
  { value: '90d', label: 'Poslednja 3 meseca' },
];

export const SORT_OPTIONS: SelectOption[] = [
  { value: '', label: 'Najnoviji projekti' },
  { value: 'urgent', label: 'Najhitniji zahtevi' },
  { value: 'updated', label: 'Nedavno ažurirani projekti' },
  { value: 'oldest', label: 'Najstariji projekti' },
];

export const CONDITION_OPTIONS: SelectOption[] = [
  { value: 'new_or_reusable', label: 'Može i ispravan polovan' },
  { value: 'new_only', label: 'Samo nov' },
];

/** Categories under the kind of help they belong to, in the order in which we list kinds of help. */
export function categoryGroups(categories: readonly CategoryInfo[]): SelectGroup[] {
  return HELP_GROUPS.map((group: HelpGroup) => ({
    label: HELP_GROUP_LABELS[group],
    options: categories
      .filter((category) => category.group === group)
      .map((category) => ({ value: category.slug, label: category.name })),
  })).filter((group) => group.options.length > 0);
}

export function settlementOptions(initiative: InitiativeInfo | null): SelectOption[] {
  return (initiative?.settlements ?? []).map(({ slug, name }) => ({ value: slug, label: name }));
}
