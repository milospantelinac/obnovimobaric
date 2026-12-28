import type { InitiativeInfo, SitemapEntry } from '@obnovimo/shared';

const PAGES = [
  '/',
  '/projekti',
  '/materijal',
  '/usluge',
  '/ko-nudi-pomoc',
  '/kako-pomoci',
  '/spisak-za-firme',
  '/prijavi-stetu',
  '/prijava-opstini',
  '/organizacije',
  '/o-inicijativi',
  '/bezbednost',
  '/transparentnost',
  '/politika-privatnosti',
  '/uslovi-koriscenja',
];

/** Built for each request, so a project that is no longer public leaves the sitemap immediately. */
export default defineEventHandler(async (event) => {
  const { siteUrl } = useRuntimeConfig(event).public;
  const [initiative, projects] = await Promise.all([
    readPublicApi<InitiativeInfo>(event, '/initiative'),
    readPublicApi<SitemapEntry[]>(event, '/projects/sitemap'),
  ]);

  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8');
  setResponseHeader(event, 'Cache-Control', 'no-cache');

  const urls = initiative.isDemo
    ? []
    : [
        ...PAGES.map((path) => `<url><loc>${siteUrl}${path}</loc></url>`),
        // Slugs contain only a-z, 0-9 and "-", so there is nothing to escape.
        ...projects.map(
          ({ slug, updatedAt }) =>
            `<url><loc>${siteUrl}/projekti/${slug}</loc><lastmod>${updatedAt}</lastmod></url>`,
        ),
      ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
});
