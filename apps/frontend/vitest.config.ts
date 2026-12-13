import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import Unimport from 'unimport/unplugin';
import { defineConfig } from 'vitest/config';

const path = (relative: string): string => fileURLToPath(new URL(relative, import.meta.url));

/**
 * Single components and functions in a simulated browser. What needs the whole application (pages,
 * sessions, the server) is tested in a real one, see tests/e2e.
 */
export default defineConfig({
  plugins: [
    vue(),
    // Nuxt imports these by itself. Its own functions are replaced by tests/support/nuxt.ts.
    Unimport.vite({
      presets: [
        'vue',
        {
          from: '~/tests/support/nuxt',
          imports: ['navigateTo', 'useNuxtApp', 'useRoute', 'useRuntimeConfig', 'useState'],
        },
        { from: 'h3', imports: ['defineEventHandler', 'setResponseHeader'] },
        { from: '~/server/utils/public-api', imports: ['readPublicApi'] },
      ],
      dirs: [path('./composables'), path('./utils')],
      addons: { vueTemplate: true },
    }),
  ],
  resolve: {
    alias: {
      '~': path('.'),
      '#components': path('./tests/support/nuxt.ts'),
    },
  },
  define: { 'import.meta.client': 'true', 'import.meta.server': 'false' },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.spec.ts'],
    setupFiles: ['tests/support/setup.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    // contrast.spec.ts reads the colours from the stylesheet, which would otherwise be empty.
    css: true,
  },
});
