import { type BrowserContext, expect, test as base } from '@playwright/test';

/** What an antivirus or another program on this computer adds to pages, see playwright.config.ts. */
const IGNORED_HOSTS = (process.env.E2E_IGNORED_HOSTS ?? '').split(',').filter(Boolean);
const isIgnored = (url: URL): boolean => IGNORED_HOSTS.includes(url.hostname);

const IGNORED_MESSAGES = [
  // An answer such as 404 or 422, which many tests ask for on purpose, and the page that explains it.
  /^Failed to load resource/,
  /NUXT_E1005/,
  // Playwright itself adds a style before it takes a picture in Safari's engine.
  /^Refused to apply a stylesheet/,
];

export const test = base.extend<{ problems: string[] }>({
  /**
   * What goes wrong on any page of a test without being visible: a script that breaks, something that
   * the browser refuses, a request to another site. A test fails if anything is left here at its end.
   */
  problems: [
    async ({ browser, baseURL }, use) => {
      const problems: string[] = [];
      const site = new URL(baseURL ?? 'http://localhost').origin;

      const watch = (context: BrowserContext): void => {
        if (IGNORED_HOSTS.length > 0) {
          void context.route(isIgnored, (route) => route.fulfill({ body: '' }));
        }
        // Some refusals are only an event, for example when a package wants to generate code.
        void context.addInitScript(() => {
          addEventListener('securitypolicyviolation', ({ violatedDirective, blockedURI }) => {
            // Styles have a message of their own, see above.
            if (violatedDirective.startsWith('style-src')) return;
            // eslint-disable-next-line no-console -- so that it arrives with the other messages
            console.error(`refused because of ${violatedDirective}: ${blockedURI}`);
          });
        });
        context.on('weberror', (found) => problems.push(`script error: ${found.error().message}`));
        context.on('console', (message) => {
          const text = message.text();
          if (message.type() === 'error' && !IGNORED_MESSAGES.some((known) => known.test(text))) {
            problems.push(`console: ${text}`);
          }
        });
        context.on('request', (request) => {
          const url = new URL(request.url());
          if (url.protocol.startsWith('http') && url.origin !== site && !isIgnored(url)) {
            problems.push(`request to another site: ${request.url()}`);
          }
        });
        context.on('response', (response) => {
          if (response.status() >= 500) problems.push(`${response.status()}: ${response.url()}`);
        });
      };

      browser.on('context', watch);
      await use(problems);
      browser.off('context', watch);
      expect(problems, 'problems that nobody sees').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
