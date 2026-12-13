<script setup lang="ts">
import { NuxtLink } from '#components';
import { formatNumber, type VisitCount } from '@obnovimo/shared';

/** How visits are divided: by country, by source, by device… The most frequent ones come first. */
const props = defineProps<{
  title: string;
  rows: readonly VisitCount[];
  total: number;
  name: (key: string | null) => string;
  /** Shows only these visits, or all of them again. Some divisions can't be used as a filter. */
  to?: (key: string) => { path: string; query: Record<string, string | undefined> };
  selected?: string | undefined;
  /** The picture in front already says everything, such as a flag. */
  withoutName?: boolean;
}>();

const share = (visits: number): number => (props.total > 0 ? (visits / props.total) * 100 : 0);
const percent = (visits: number): string => {
  const value = share(visits);
  return value > 0 && value < 1 ? '<1%' : `${Math.round(value)}%`;
};
</script>

<template>
  <AdminPanel :title="title">
    <p v-if="rows.length === 0" class="text-ink-soft">Nema poseta.</p>
    <ul v-else class="space-y-1">
      <li v-for="row in rows" :key="row.key ?? ''">
        <component
          :is="to && row.key ? NuxtLink : 'div'"
          v-bind="to && row.key ? { to: to(row.key) } : {}"
          :aria-current="selected && selected === row.key ? 'true' : undefined"
          class="rounded-control aria-[current=true]:bg-sage -mx-2 block min-h-11 px-2 py-1.5"
          :class="{ 'group hover:bg-sage': to && row.key }"
        >
          <span class="flex items-center gap-3">
            <slot name="picture" :row="row" />
            <span
              v-if="!withoutName"
              class="break-long min-w-0 flex-1 underline-offset-4 group-hover:underline"
              >{{ name(row.key) }}</span
            >
            <span class="figures ml-auto font-semibold">{{ formatNumber(row.visits) }}</span>
            <span class="figures text-small text-ink-soft w-11 text-right">{{
              percent(row.visits)
            }}</span>
          </span>
          <span class="bg-rule mt-1 block h-2 overflow-hidden rounded-full" aria-hidden="true">
            <span
              class="bg-forest block h-full rounded-full"
              :style="{ width: `${share(row.visits)}%` }"
            />
          </span>
        </component>
      </li>
    </ul>
  </AdminPanel>
</template>
