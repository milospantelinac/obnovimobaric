import type { ImageVariant, PublicImage } from '@obnovimo/shared';

const SIZES = { small: 480, medium: 960, large: 1600 } as const;

export function imageUrl(id: string, variant: ImageVariant): string {
  return `/api/v1/media/${id}/${variant}`;
}

/** The sizes that exist on the server, with their real widths, so the browser picks the right one. */
export function imageSrcset({ id, width, height }: PublicImage): string {
  const longest = Math.max(width, height);
  const seen = new Set<number>();
  return (Object.keys(SIZES) as (keyof typeof SIZES)[])
    .flatMap((variant) => {
      const actual = Math.round(width * Math.min(1, SIZES[variant] / longest));
      if (seen.has(actual)) return [];
      seen.add(actual);
      return [`${imageUrl(id, variant)} ${actual}w`];
    })
    .join(', ');
}

const HOUSES = ['kuca-1', 'kuca-2', 'kuca-3', 'kuca-4', 'kuca-5'] as const;

/**
 * A drawing for a project without photographs, made by `build/illustrations.mjs`. The same project
 * always gets the same house, also on another page.
 */
export function illustrationUrl(slug: string, isCompleted = false): string {
  let sum = 0;
  for (const character of slug) sum = (sum * 31 + character.charCodeAt(0)) % 9973;
  const name = isCompleted ? 'obnovljena' : HOUSES[sum % HOUSES.length];
  return `/illustrations/${name}.svg`;
}
