<script setup lang="ts">
import { BrickWall, Hammer, House } from '@lucide/vue';

/**
 * Families, materials and services are three views of the same needs. Each keeps an address of its
 * own, but the visitor switches between them in one place.
 */
const TABS = [
  { label: 'Porodice', to: '/projekti', icon: House },
  { label: 'Materijal', to: '/materijal', icon: BrickWall },
  { label: 'Usluge', to: '/usluge', icon: Hammer },
];
/** Only these filters mean the same in all three lists. */
const SHARED_FILTERS = ['q', 'priority', 'settlement'] as const;

const route = useRoute();
const query = computed(() =>
  Object.fromEntries(
    Object.entries(readFilters(route.query, SHARED_FILTERS)).filter(([, value]) => value !== ''),
  ),
);
</script>

<template>
  <nav aria-label="Šta je potrebno">
    <ul
      class="border-forest rounded-control flex flex-wrap overflow-hidden border-2 bg-white sm:inline-flex"
    >
      <li
        v-for="tab in TABS"
        :key="tab.to"
        class="border-forest not-first:border-l-2 flex-auto text-center"
      >
        <NuxtLink
          :to="{ path: tab.to, query }"
          :aria-current="route.path === tab.to ? 'page' : undefined"
          class="text-forest hover:bg-sage aria-[current=page]:bg-forest flex min-h-12 items-center justify-center gap-2 px-2 font-semibold -outline-offset-4 aria-[current=page]:text-white aria-[current=page]:outline-white sm:px-6"
        >
          <component :is="tab.icon" :size="20" class="max-sm:hidden shrink-0" aria-hidden="true" />
          {{ tab.label }}
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
