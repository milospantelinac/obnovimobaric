<script setup lang="ts">
/**
 * How much has arrived. What can be counted has one box for each piece, like a form that somebody
 * fills in: a solid box has arrived, a hatched one is still needed, a half-filled one has been
 * started. Larger quantities are one long bar. The numbers are always written next to it, so the
 * drawing itself is hidden from screen readers.
 */
const props = withDefaults(
  defineProps<{
    done: number;
    total: number;
    /** Started but not finished. */
    partial?: number;
    /** Lower boxes, for a card with little room. */
    slim?: boolean;
  }>(),
  { partial: 0 },
);

/** More boxes than this would be too narrow on a phone. */
const MOST_BOXES = 12;

const percent = (value: number): number => Math.max(0, Math.min(100, value * 100));

/** How full each box is. A bar is a single box. */
const boxes = computed(() => {
  const { done, partial, total } = props;
  if (!Number.isInteger(total) || total < 1 || total > MOST_BOXES) {
    return [total > 0 ? percent((done + partial / 2) / total) : 0];
  }
  return Array.from({ length: total }, (_, index) =>
    index >= done && index < done + partial ? 50 : percent(done - index),
  );
});
</script>

<template>
  <div class="flex gap-1" aria-hidden="true">
    <span
      v-for="(full, index) in boxes"
      :key="index"
      class="rounded-control block min-w-0 flex-1 overflow-hidden border"
      :class="[full > 0 ? 'border-forest' : 'border-field', slim ? 'h-2.5' : 'h-4']"
    >
      <!-- Widths are attributes, because the security policy allows no inline styles. -->
      <svg class="hatch block h-full w-full bg-white">
        <rect v-if="full > 0" height="100%" :width="`${full}%`" class="fill-forest" />
      </svg>
    </span>
  </div>
</template>
