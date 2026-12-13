import type { InitiativeInfo, SitemapEntry } from '@obnovimo/shared';
import type { H3Event } from 'h3';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import robots from '~/server/routes/robots.txt';
import sitemap from '~/server/routes/sitemap.xml';
import { readPublicApi } from '~/server/utils/public-api';

vi.mock('~/server/utils/public-api', () => ({ readPublicApi: vi.fn() }));

const headers = new Map<string, string>();
const event = {
  node: { res: { setHeader: (name: string, value: string) => headers.set(name, value) } },
} as unknown as H3Event;

let isDemo = false;
const projects: SitemapEntry[] = [
  { slug: 'obnova-krova-ab12c', updatedAt: '2026-12-01T10:00:00.000Z' },
];
beforeEach(() => {
  vi.mocked(readPublicApi).mockImplementation(async (_event, path) =>
    path === '/initiative' ? ({ isDemo } as InitiativeInfo) : projects,
  );
});

describe('a site with real families', () => {
  beforeEach(() => {
    isDemo = false;
  });

  it('keeps search engines out of everything private', async () => {
    const text = await robots(event);
    expect(text).toContain('Disallow: /nalog\n');
    expect(text).toContain('Disallow: /admin\n');
    expect(text).toContain('Disallow: /api/\n');
    expect(text).toContain('Sitemap: https://obnova.test/sitemap.xml\n');
  });

  it('lists public pages and projects', async () => {
    const xml = await sitemap(event);
    expect(xml).toContain('<loc>https://obnova.test/</loc>');
    expect(xml).toContain(
      '<loc>https://obnova.test/projekti/obnova-krova-ab12c</loc><lastmod>2026-12-01T10:00:00.000Z</lastmod>',
    );
    expect(xml).not.toMatch(/nalog|admin|prijava</);
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    expect(parsed.getElementsByTagName('url').length).toBeGreaterThan(10);
    // Never stored, so a project that a family hides is gone with the next request.
    expect(headers.get('Cache-Control')).toBe('no-cache');
  });
});

describe('a site with demo data', () => {
  beforeEach(() => {
    isDemo = true;
  });

  it('is not shown by search engines at all', async () => {
    expect(await robots(event)).toBe('User-agent: *\nDisallow: /\n');
    expect(await sitemap(event)).not.toContain('<loc>');
  });
});
