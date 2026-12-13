import { describe, expect, it } from 'vitest';
import config from '~/nuxt.config.ts?raw';
import { apiQuery, readFilters, splitFilter } from '~/utils/filters';
import { isPrivatePath, safeReturnPath } from '~/utils/paths';

describe('where to continue after signing in', () => {
  it.each(['/nalog/podesavanja', '/projekti/obnova-krova-ab12c?x=1#kontakt', '/prijavi-stetu'])(
    'accepts %s',
    (path) => {
      expect(safeReturnPath(path)).toBe(path);
    },
  );

  it.each([
    'https://example.org',
    '//example.org',
    '/\\example.org',
    '/\t/example.org',
    'javascript:alert(1)',
    'nalog',
    '',
    undefined,
    ['/nalog', '/admin'],
  ])('never leads away from the site: %j', (value) => {
    expect(safeReturnPath(value)).toBe('/nalog');
  });
});

describe('pages behind a login', () => {
  it.each(['/nalog', '/nalog/projekti/1', '/admin', '/admin/korisnici', '/prijavi-stetu/1/steta'])(
    '%s is private',
    (path) => {
      expect(isPrivatePath(path)).toBe(true);
    },
  );
  it.each([
    '/',
    '/nalogodavac',
    '/administracija',
    '/prijavi-stetu',
    '/prijava',
    '/projekti/admin',
  ])('%s is public', (path) => {
    expect(isPrivatePath(path)).toBe(false);
  });

  it('are the same ones that the server leaves to the browser', () => {
    const rules = [...config.matchAll(/'(\/[^']+)': \{ ssr: false \}/g)].map(([, rule]) => rule);
    expect(rules).toEqual(['/nalog/**', '/admin/**', '/prijavi-stetu/*/**']);
  });
});

describe('filters in the address', () => {
  const KEYS = ['type', 'category', 'q'] as const;

  it('are read the same with and without scripts', () => {
    const shared = { type: 'material', category: '', q: '' };
    expect(readFilters({ type: 'material' }, KEYS)).toEqual(shared);
    expect(readFilters({ type: 'material', page: '3', other: 'x' }, KEYS)).toEqual(shared);
    expect(readFilters({ type: ['material', 'service'], q: null }, KEYS).type).toBe(
      'material,service',
    );
    expect(splitFilter('material,service')).toEqual(['material', 'service']);
    expect(splitFilter('')).toEqual([]);
  });

  it('never turn a broken page number into an error', () => {
    for (const page of ['0', '-1', '1.5', 'abc', '1', ['x']]) {
      expect(apiQuery({}, { page }).page).toBeUndefined();
    }
    expect(apiQuery({ q: 'crep' }, { page: '2' })).toEqual({ q: 'crep', page: 2 });
  });
});
