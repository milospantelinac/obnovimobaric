<script setup lang="ts">
import type { Crumb } from '~/types/ui';

defineProps<{ title: string; crumbs?: Crumb[] }>();
</script>

<template>
  <header class="shell pt-6 pb-8 lg:pt-8 lg:pb-10">
    <UiBreadcrumbs v-if="crumbs" :items="crumbs" class="mb-5" />
    <div v-if="$slots.tabs" class="mb-6"><slot name="tabs" /></div>
    <h1 class="text-h1 max-w-[22ch] font-extrabold" tabindex="-1">{{ title }}</h1>
    <div v-if="$slots.default" class="text-lead text-ink-soft mt-4 max-w-(--container-text)">
      <slot />
    </div>
  </header>
</template>
