<script setup lang="ts">
/** One entry of a list in the administration: its state on top, what can be done at the bottom. */
defineProps<{ quiet?: boolean }>();
</script>

<template>
  <li
    class="border-rule rounded-surface flex min-w-0 flex-col border p-5"
    :class="quiet ? 'bg-sage' : 'bg-white'"
  >
    <div
      v-if="$slots.state || $slots.date"
      class="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
    >
      <div class="flex flex-wrap items-center gap-2"><slot name="state" /></div>
      <p class="text-small text-ink-soft"><slot name="date" /></p>
    </div>
    <div class="flex-1"><slot /></div>
    <div
      v-if="$slots.actions"
      class="border-rule mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 border-t pt-3"
    >
      <slot name="actions" />
    </div>
  </li>
</template>
