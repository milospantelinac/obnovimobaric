import { randomBytes } from 'node:crypto';
import { slugify } from '@obnovimo/shared';

/** For drafts, which nobody can open by address anyway. */
export function temporarySlug(): string {
  return `nacrt-${randomBytes(8).toString('hex')}`;
}

/** Readable, unique, and without numbering that would reveal how many projects there are. */
export function publicSlug(title: string): string {
  return `${slugify(title) || 'projekat-obnove'}-${randomSuffix()}`;
}

function randomSuffix(): string {
  return randomBytes(4).readUInt32BE().toString(36).padStart(7, '0').slice(0, 5);
}
