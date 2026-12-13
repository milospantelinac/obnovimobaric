<script setup lang="ts" generic="Value extends string">
import { CircleAlert } from '@lucide/vue';
import { FILTER_KEY } from '~/composables/useFilterForm';
import type { Choice } from '~/types/ui';

/** One answer (radio buttons) or, with an array as the model, several answers (checkboxes). */
const props = defineProps<{
  name: string;
  legend: string;
  hint?: string;
  optional?: boolean;
  options: readonly Choice<Value>[];
  /** Two columns on wider screens, for short labels. */
  columns?: boolean;
}>();
const model = defineModel<Value | Value[] | null>({ required: true });
const { id, error, describedBy, changed } = useField(
  () => props.name,
  () => Boolean(props.hint),
  () => props.legend,
);
const isFilter = inject(FILTER_KEY, false);
const isMultiple = computed(() => Array.isArray(model.value));
</script>

<template>
  <!-- The summary of errors links to this element. -->
  <fieldset :id="id" :aria-describedby="describedBy" tabindex="-1" class="min-w-0">
    <legend class="font-semibold">
      {{ legend }}
      <span v-if="optional && !isFilter" class="text-ink-soft font-normal whitespace-nowrap"
        >(nije obavezno)</span
      >
    </legend>
    <p v-if="hint" :id="`${id}-hint`" class="text-small text-ink-soft mt-1">{{ hint }}</p>
    <p v-if="error" :id="`${id}-error`" class="text-danger mt-2 flex gap-2 font-medium">
      <CircleAlert :size="20" class="mt-1 shrink-0" aria-hidden="true" />
      <span><span class="sr-only">Greška: </span>{{ error }}</span>
    </p>
    <div
      class="rounded-control mt-2 overflow-hidden border bg-white"
      :class="[error ? 'border-danger' : 'border-field', { 'sm:grid sm:grid-cols-2': columns }]"
    >
      <label
        v-for="option in options"
        :key="option.value"
        class="border-rule hover:bg-paper -mt-px flex min-h-12 gap-3 border-t px-4 py-3"
      >
        <input
          v-model="model"
          :type="isMultiple ? 'checkbox' : 'radio'"
          :name="name"
          :value="option.value"
          class="tick mt-0.5 shrink-0"
          @change="changed"
        />
        <span class="min-w-0">
          {{ option.label }}
          <span v-if="option.hint" class="text-small text-ink-soft block">{{ option.hint }}</span>
        </span>
      </label>
    </div>
  </fieldset>
</template>
