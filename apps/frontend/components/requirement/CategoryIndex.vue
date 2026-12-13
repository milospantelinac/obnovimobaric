<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';
import {
  type CategorySummary,
  formatQuantity,
  HELP_GROUP_LABELS,
  HELP_GROUPS,
  pluralize,
  PLURALS,
} from '@obnovimo/shared';

/** Everything that is missing, added up by category, like the summary page of a bill of quantities. */
const props = defineProps<{ summaries: CategorySummary[]; path: string }>();

const groups = computed(() =>
  HELP_GROUPS.map((group) => ({
    key: group,
    label: HELP_GROUP_LABELS[group],
    items: props.summaries.filter((summary) => summary.category.group === group),
  })).filter((group) => group.items.length > 0),
);

/** Pieces and square metres can't be added together, so each unit keeps its own number. */
const quantityText = (summary: CategorySummary): string =>
  joinWords(summary.quantities.map(({ outstanding, unit }) => formatQuantity(outstanding, unit)));
</script>

<template>
  <div class="space-y-10">
    <section v-for="group in groups" :key="group.key" :aria-label="group.label">
      <h3 v-if="groups.length > 1" class="text-h3 mb-3">{{ group.label }}</h3>
      <ul class="border-ink border-t-2">
        <li
          v-for="summary in group.items"
          :key="summary.category.slug"
          class="border-rule group hover:bg-sage focus-within:bg-sage relative flex items-center gap-3 border-b sm:px-3"
        >
          <div class="min-w-0 flex-1 py-4">
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:flex-nowrap">
              <component :is="groups.length > 1 ? 'h4' : 'h3'" class="text-h4 w-full sm:w-auto">
                <NuxtLink
                  :to="{ path, query: { category: summary.category.slug } }"
                  class="underline-offset-4 group-hover:underline after:absolute after:inset-0"
                  >{{ summary.category.name }}</NuxtLink
                >
              </component>
              <span class="leader hidden sm:block" aria-hidden="true" />
              <p v-if="summary.quantities.length > 0" class="figures font-semibold">
                {{ quantityText(summary) }}
              </p>
              <p class="figures text-ink-soft sm:w-32 sm:text-right">
                {{ pluralize(summary.projectCount, PLURALS.family) }}
              </p>
            </div>
            <p v-if="summary.urgentCount > 0" class="text-small text-amber mt-1 font-semibold">
              Hitno: {{ pluralize(summary.urgentCount, PLURALS.requirement) }}
            </p>
          </div>
          <!-- Other lists on the site look the same, but lead nowhere. -->
          <ChevronRight :size="22" class="text-ink-soft shrink-0" aria-hidden="true" />
        </li>
      </ul>
    </section>
  </div>
</template>
