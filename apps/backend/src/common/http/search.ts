import { normalizeForSearch } from '@obnovimo/shared';

const MAX_WORDS = 6;

/**
 * Splits what a visitor typed into words that all have to be found. "PVC prozor" therefore also
 * finds "prozori od PVC-a", and Cyrillic finds Latin.
 */
export function searchWords(query: string | undefined): string[] {
  if (!query) return [];
  return normalizeForSearch(query)
    .split(' ')
    .filter((word) => word !== '')
    .slice(0, MAX_WORDS);
}
