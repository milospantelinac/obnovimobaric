import js from '@eslint/js';
import { createConfigForNuxt } from '@nuxt/eslint-config';
import prettier from 'eslint-config-prettier/flat';
import vueAccessibility from 'eslint-plugin-vuejs-accessibility';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Rules for code. What code looks like is Prettier's job. */

const NODE_CODE = [
  'apps/backend/{src,test,scripts}/**/*.ts',
  'apps/backend/*.ts',
  'packages/shared/{src,tests}/**/*.ts',
  'tests/e2e/**/*.ts',
];

const nuxt = await createConfigForNuxt({
  features: { stylistic: false, import: false, tooling: false },
  dirs: {
    root: ['apps/frontend'],
    src: ['apps/frontend'],
    pages: ['apps/frontend/pages'],
    layouts: ['apps/frontend/layouts'],
    components: ['apps/frontend/components'],
    componentsPrefixed: [],
    composables: ['apps/frontend/composables'],
    plugins: ['apps/frontend/plugins'],
    middleware: ['apps/frontend/middleware'],
  },
}).toConfigs();

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.nuxt/**',
      '**/.output/**',
      '**/generated/**',
      '**/test-results/**',
      '**/playwright-report/**',
      'uploads/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['infrastructure/**/*.mjs', 'apps/backend/scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    // A part of it runs inside a page.
    files: ['tests/e2e/old-browsers/*.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },

  {
    files: NODE_CODE,
    extends: [...tseslint.configs.recommendedTypeChecked, ...tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      globals: globals.node,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // A forgotten "await" can leave a transaction half done.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/consistent-type-imports': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      'no-console': 'error',
    },
  },
  {
    // Commands talk to the person who runs them.
    files: ['apps/backend/src/cli/**/*.ts', 'apps/backend/scripts/**/*.ts'],
    rules: { 'no-console': 'off' },
  },

  // Nuxt's own rules describe a whole repository, so they are limited to the frontend here.
  ...nuxt
    .filter((config) => Object.keys(config).some((key) => !['name', 'ignores'].includes(key)))
    .map((config) => ({
      ...config,
      files: (config.files ?? ['**/*.{ts,vue,mjs}'])
        .flat()
        .map((pattern) =>
          pattern.startsWith('apps/frontend/') ? pattern : `apps/frontend/${pattern}`,
        ),
    })),
  ...vueAccessibility.configs['flat/recommended'].map((config) => ({
    ...config,
    files: ['apps/frontend/**/*.vue'],
  })),
  {
    files: ['apps/frontend/**/*.vue'],
    rules: {
      // Around the field or connected by id: either is enough for browsers and screen readers.
      'vuejs-accessibility/label-has-for': ['error', { required: { some: ['nesting', 'id'] } }],
    },
  },
  prettier,
);
