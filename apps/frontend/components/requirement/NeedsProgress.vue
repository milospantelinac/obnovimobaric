<script setup lang="ts">
import { Hammer, Package } from '@lucide/vue';
import type { ProjectProgress } from '@obnovimo/shared';

/** How far a project is: one row of boxes for materials and one for services. */
const props = defineProps<{
  progress: ProjectProgress;
  /** On a card there is no room for the explanation of every kind of box. */
  compact?: boolean;
}>();

const ICONS = { materials: Package, services: Hammer };

const lines = computed(() =>
  progressLines(props.progress).map((line) => ({
    ...line,
    legend: [
      { key: 'done', label: line.words.done, count: line.done, full: 1 },
      { key: 'partial', label: line.words.partial, count: line.partial, full: 0.5 },
      {
        key: 'missing',
        label: line.words.missing,
        count: line.total - line.done - line.partial,
        full: 0,
      },
    ].filter(({ key, count }) => count > 0 && (!props.compact || key === 'partial')),
  })),
);
</script>

<template>
  <ul>
    <li v-for="line in lines" :key="line.key">
      <p class="flex flex-wrap items-center justify-between gap-x-4">
        <span class="flex items-center gap-2 font-semibold">
          <component
            :is="ICONS[line.key]"
            :size="20"
            class="text-forest shrink-0"
            aria-hidden="true"
          />
          {{ line.label }}
        </span>
        <span class="figures">
          {{ line.words.done }}
          <strong class="font-bold">{{ line.done }} od {{ line.total }}</strong>
        </span>
      </p>
      <UiMeasure :done="line.done" :partial="line.partial" :total="line.total" class="mt-1.5" />
      <ul
        v-if="line.legend.length > 0"
        class="text-small text-ink-soft figures mt-2 flex flex-wrap gap-x-4 gap-y-1"
      >
        <li v-for="item in line.legend" :key="item.key" class="flex items-center gap-1.5">
          <UiMeasure :done="item.full" :total="1" class="w-4 shrink-0" />
          {{ item.label }} {{ item.count }}
        </li>
      </ul>
    </li>
  </ul>
</template>
