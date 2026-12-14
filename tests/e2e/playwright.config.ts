import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL ?? 'https://localhost:8443';
const CHANNEL = process.env.PLAYWRIGHT_CHANNEL;
const INSTALLED = CHANNEL ? { channel: CHANNEL } : {};

/**
 * The tests open a running site, "npm run e2e:up" starts one. They can also use another one that has
 * demo data and RATE_LIMIT_ENABLED=false, for example the one from docker-compose.yml:
 *
 *   E2E_BASE_URL         the site (https://localhost:8443)
 *   E2E_MAIL_URL         Mailpit, where the messages of the site arrive (http://localhost:8026)
 *   E2E_SCREENSHOTS      a folder for pictures of every step, to look at after a design change
 *   E2E_IGNORED_HOSTS    addresses that don't belong to the site. Some antivirus programs add their own
 *                        script to every page that is opened without HTTPS, which the tests would
 *                        otherwise report as a request to another site
 *   PLAYWRIGHT_CHANNEL   "chrome" or "msedge" uses the installed browser instead of a downloaded one,
 *                        except for the projects "iphone" and "firefox"
 */
export default defineConfig({
  testDir: './specs',
  outputDir: './test-results',
  globalSetup: './support/ready.ts',
  // Every test makes its own people and projects, but they share one database and one mailbox.
  workers: process.env.CI ? 2 : 3,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    // The temporary certificate that nginx makes when it has no other.
    ignoreHTTPSErrors: /^https:\/\/localhost[:/]/.test(`${BASE_URL}/`),
    // The notice about cookies was closed before. Its own test is in privacy.spec.ts.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(BASE_URL).origin,
          localStorage: [{ name: 'ob_cookie_notice', value: '1' }],
        },
      ],
    },
    locale: 'sr-Latn-RS',
    timezoneId: 'Europe/Belgrade',
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], ...INSTALLED, viewport: { width: 1280, height: 800 } },
    },
    { name: 'phone', use: { ...devices['Pixel 7'], ...INSTALLED } },
    {
      // Between the two there are no other features, only another arrangement of the pages.
      name: 'tablet',
      testMatch: 'pages.spec.ts',
      use: {
        ...devices['Desktop Chrome'],
        ...INSTALLED,
        viewport: { width: 768, height: 1024 },
        hasTouch: true,
      },
    },
    // Safari and Firefox draw pages with other programs than Chrome, and each has faults of its own.
    { name: 'iphone', use: { ...devices['iPhone SE (3rd gen)'] } },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 } },
    },
  ],
});
