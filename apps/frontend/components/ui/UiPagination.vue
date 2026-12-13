<script setup lang="ts">
import { ArrowLeft, ArrowRight } from '@lucide/vue';

const props = defineProps<{ page: number; totalPages: number; label: string }>();
const route = useRoute();

const to = (page: number) => ({
  path: route.path,
  query: { ...route.query, page: page > 1 ? String(page) : undefined },
});
const item =
  'rounded-control flex min-h-12 items-center gap-2 px-4 font-semibold text-forest hover:bg-sage';
const isFirst = computed(() => props.page <= 1);
const isLast = computed(() => props.page >= props.totalPages);
</script>

<template>
  <nav
    v-if="totalPages > 1"
    :aria-label="label"
    class="flex flex-wrap items-center justify-between gap-3"
  >
    <NuxtLink v-if="!isFirst" :to="to(page - 1)" rel="prev" :class="item">
      <ArrowLeft :size="20" aria-hidden="true" />
      Prethodna<span class="sr-only"> strana</span>
    </NuxtLink>
    <span v-else class="hidden min-w-32 sm:block" />
    <span class="figures">Strana {{ page }} od {{ totalPages }}</span>
    <NuxtLink v-if="!isLast" :to="to(page + 1)" rel="next" :class="item">
      Sledeća<span class="sr-only"> strana</span>
      <ArrowRight :size="20" aria-hidden="true" />
    </NuxtLink>
    <span v-else class="hidden min-w-32 sm:block" />
  </nav>
</template>
