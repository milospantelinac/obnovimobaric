import { config, enableAutoUnmount } from '@vue/test-utils';
import { afterEach, beforeEach } from 'vitest';
import type { Component } from 'vue';
import { NuxtLink, resetNuxt } from './nuxt';

// Nuxt finds components by the name of their file.
const files = import.meta.glob<{ default: Component }>('../../components/**/*.vue', {
  eager: true,
});
config.global.components = {
  NuxtLink,
  ...Object.fromEntries(
    Object.entries(files).map(([path, { default: component }]) => [
      path.slice(path.lastIndexOf('/') + 1, -'.vue'.length),
      component,
    ]),
  ),
};

beforeEach(resetNuxt);
enableAutoUnmount(afterEach);
