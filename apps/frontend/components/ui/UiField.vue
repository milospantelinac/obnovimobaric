<script setup lang="ts">
import { CircleAlert } from '@lucide/vue';
import { FILTER_KEY } from '~/composables/useFilterForm';

/** Label, hint and error around one control. Used by the other components, not by pages. */
defineProps<{
  id: string;
  label: string;
  hint?: string | undefined;
  error?: string;
  optional?: boolean;
}>();
const isFilter = inject(FILTER_KEY, false);
</script>

<template>
  <div>
    <label :for="id" class="block font-semibold">
      {{ label }}
      <span v-if="optional && !isFilter" class="text-ink-soft font-normal whitespace-nowrap"
        >(nije obavezno)</span
      >
    </label>
    <p v-if="hint" :id="`${id}-hint`" class="text-small text-ink-soft mt-1">{{ hint }}</p>
    <div class="mt-2">
      <slot />
    </div>
    <p v-if="error" :id="`${id}-error`" class="text-danger mt-2 flex gap-2 font-medium">
      <CircleAlert :size="20" class="mt-1 shrink-0" aria-hidden="true" />
      <span><span class="sr-only">Greška: </span>{{ error }}</span>
    </p>
  </div>
</template>
