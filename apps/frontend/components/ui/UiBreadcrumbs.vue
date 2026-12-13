<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';
import type { Crumb } from '~/types/ui';

const props = defineProps<{ items: Crumb[] }>();
const { siteUrl } = useRuntimeConfig().public;
const all = computed<Crumb[]>(() => [{ label: 'Početna', to: '/' }, ...props.items]);

useStructuredData(() => ({
  '@type': 'BreadcrumbList',
  itemListElement: all.value.map((crumb, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: crumb.label,
    ...(crumb.to && { item: `${siteUrl}${crumb.to}` }),
  })),
}));
</script>

<template>
  <nav aria-label="Putanja do ove stranice" class="text-small">
    <ol class="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      <!-- On a phone the title of a project would take a line of its own, right above the same title. -->
      <li
        v-for="(crumb, index) in all"
        :key="crumb.label"
        class="flex items-center gap-1.5"
        :class="{ 'max-sm:hidden': !crumb.to && all.length > 2 }"
      >
        <ChevronRight v-if="index > 0" :size="16" class="text-ink-soft" aria-hidden="true" />
        <NuxtLink v-if="crumb.to" :to="crumb.to" class="link py-1.5">{{ crumb.label }}</NuxtLink>
        <span v-else aria-current="page" class="text-ink-soft py-1.5">{{ crumb.label }}</span>
      </li>
    </ol>
  </nav>
</template>
