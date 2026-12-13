import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EARLY_SCRIPT } from './build/early-script.mjs';

const isDevelopment = process.env.NODE_ENV !== 'production';

/**
 * Browsers since the beginning of 2021. Anything older still gets readable pages, because every
 * public page is rendered on the server.
 */
const FLAGS = join(
  dirname(createRequire(import.meta.url).resolve('flag-icons/package.json')),
  'flags/4x3',
);

const BROWSERS = ['chrome88', 'edge88', 'firefox78', 'safari14.1'];

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  srcDir: '.',
  serverDir: 'server',
  telemetry: false,
  devtools: { enabled: false },
  // Shown in the pages behind a login until the scripts arrive.
  spaLoadingTemplate: 'spa-loading-template.html',

  modules: ['@pinia/nuxt'],
  components: [{ path: '~/components', pathPrefix: false }],
  css: ['~/assets/css/main.css'],

  app: {
    head: {
      htmlAttrs: { lang: 'sr-Latn-RS' },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#F6F4EE' },
        // Otherwise iOS turns quantities such as "850 120" into phone links.
        { name: 'format-detection', content: 'telephone=no' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'icon', href: '/favicon-48.png', type: 'image/png', sizes: '48x48' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
      ],
      script: [{ innerHTML: EARLY_SCRIPT }],
    },
  },

  // Every value can be changed when the server starts: NUXT_API_URL, NUXT_PUBLIC_SITE_URL, …
  runtimeConfig: {
    /** Where the Nuxt server reaches the API. Inside Docker this is http://backend:4000. */
    apiUrl: 'http://localhost:4000',
    public: {
      siteUrl: 'http://localhost:3000',
      /** Shown only if they are set, so the site never offers a contact that nobody reads. */
      contactEmail: '',
      repositoryUrl: '',
      operatorName: '',
    },
  },

  routeRules: {
    '/**': {
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
      },
    },
    // Pages behind a login are rendered in the browser, so the server never sees a session. The same
    // list is in utils/paths.ts.
    '/nalog/**': { ssr: false },
    '/admin/**': { ssr: false },
    '/prijavi-stetu/*/**': { ssr: false },
  },

  features: {
    // One cached stylesheet instead of styles repeated in every page. It also keeps the CSP strict.
    inlineStyles: false,
  },

  experimental: {
    // Import maps need Safari 16.4. Without them older iPhones can start the application too.
    entryImportMap: false,
    appManifest: false,
    emitRouteChunkError: 'automatic',
    payloadExtraction: false,
    defaults: { nuxtLink: { prefetchOn: { interaction: true, visibility: false } } },
  },

  postcss: {
    plugins: {
      '@tailwindcss/postcss': { optimize: false },
      [fileURLToPath(new URL('./build/old-browsers.mjs', import.meta.url))]: {},
    },
  },

  vite: {
    // Forms load it on demand. Known in advance, it doesn't reload the page in the middle of typing.
    optimizeDeps: { include: ['zod'] },
    build: {
      target: BROWSERS,
      cssTarget: BROWSERS,
      // Small fonts would otherwise become data: URLs, which the Content-Security-Policy refuses.
      assetsInlineLimit: 0,
    },
  },

  nitro: {
    compressPublicAssets: { gzip: true, brotli: true },
    // The flags of countries in the statistics: /flags/rs.svg.
    publicAssets: [{ dir: FLAGS, baseURL: '/flags', maxAge: 60 * 60 * 24 * 30 }],
    // In production nginx sends /api to the backend. During development there is no nginx.
    ...(isDevelopment && {
      devProxy: {
        '/api': {
          target: `${process.env.NUXT_API_URL ?? 'http://localhost:4000'}/api`,
          changeOrigin: false,
          xfwd: true,
        },
      },
    }),
  },

  typescript: {
    strict: true,
    tsConfig: {
      compilerOptions: {
        noUncheckedIndexedAccess: true,
        noImplicitOverride: true,
        noFallthroughCasesInSwitch: true,
        noImplicitReturns: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
      },
    },
  },
});
