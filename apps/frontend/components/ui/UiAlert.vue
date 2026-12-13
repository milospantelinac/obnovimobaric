<script setup lang="ts">
import { CircleAlert, CircleCheck, Info, TriangleAlert } from '@lucide/vue';

defineProps<{
  tone?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
}>();

const TONES = {
  info: { icon: Info, box: 'border-rule bg-white', mark: 'text-forest' },
  success: { icon: CircleCheck, box: 'border-forest bg-sage', mark: 'text-forest' },
  warning: { icon: TriangleAlert, box: 'border-amber bg-amber-soft', mark: 'text-amber' },
  error: { icon: CircleAlert, box: 'border-danger bg-danger-soft', mark: 'text-danger' },
};
</script>

<template>
  <div
    class="rounded-surface flex gap-3 border p-4 sm:gap-4 sm:p-5"
    :class="TONES[tone ?? 'info'].box"
  >
    <component
      :is="TONES[tone ?? 'info'].icon"
      :size="24"
      class="mt-0.5 shrink-0"
      :class="TONES[tone ?? 'info'].mark"
      aria-hidden="true"
    />
    <div class="min-w-0 flex-1">
      <p v-if="title" class="font-semibold">{{ title }}</p>
      <slot />
    </div>
  </div>
</template>
