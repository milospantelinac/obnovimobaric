import type { InitiativeInfo } from '@obnovimo/shared';

export default defineEventHandler(async (event) => {
  const { siteUrl } = useRuntimeConfig(event).public;
  const initiative = await readPublicApi<InitiativeInfo>(event, '/initiative').catch(() => null);

  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8');
  setResponseHeader(event, 'Cache-Control', 'public, max-age=3600');

  // Search engines must never present made-up families as real ones.
  if (initiative?.isDemo) return 'User-agent: *\nDisallow: /\n';

  return [
    'User-agent: *',
    // Photographs of public projects, so that shared links have a picture.
    'Allow: /api/v1/media/',
    'Disallow: /api/',
    'Disallow: /nalog',
    'Disallow: /admin',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n');
});
