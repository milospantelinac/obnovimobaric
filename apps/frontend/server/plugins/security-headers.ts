import { randomBytes } from 'node:crypto';

/**
 * A strict Content-Security-Policy. Only our own files run, plus the few inline scripts that Nuxt
 * writes into the page, which carry a number that is different for every response.
 *
 * The page body is left without that number on purpose. If somebody ever managed to place a script
 * into the content, the browser would refuse it.
 */
export default defineNitroPlugin((nitroApp) => {
  if (import.meta.dev) return;

  nitroApp.hooks.hook('render:html', (html, { event }) => {
    const nonce = randomBytes(16).toString('base64');
    const mark = (parts: string[]): string[] =>
      parts.map((part) => part.replace(/<script(?=[\s>])/g, `<script nonce="${nonce}"`));

    html.head = mark(html.head);
    html.bodyPrepend = mark(html.bodyPrepend);
    html.bodyAppend = mark(html.bodyAppend);

    const isSecure = useRuntimeConfig(event).public.siteUrl.startsWith('https:');
    setResponseHeader(event, 'Content-Security-Policy', policy(nonce, isSecure));
    // The browser asks again each time, so a withdrawn project disappears at once.
    setResponseHeader(event, 'Cache-Control', 'no-cache');
  });

  nitroApp.hooks.hook('render:response', (response) => {
    if (response.headers) delete response.headers['x-powered-by'];
  });
});

function policy(nonce: string, isSecure: boolean): string {
  return [
    // Only for files that a page will need later, such as a dialog. Firefox checks them against this
    // rule. Everything else has a rule of its own below.
    "default-src 'self'",
    "child-src 'none'",
    "media-src 'none'",
    "object-src 'none'",
    `script-src 'self' 'nonce-${nonce}'`,
    "style-src 'self'",
    "font-src 'self'",
    // blob: shows a photograph before it is uploaded.
    "img-src 'self' blob:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isSecure ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}
