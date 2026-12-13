<script setup lang="ts">
import { formatNumber } from '@obnovimo/shared';

const props = withDefaults(
  defineProps<{
    name: string;
    label: string;
    hint?: string;
    optional?: boolean;
    rows?: number;
    maxlength: number;
  }>(),
  { hint: undefined, rows: 5 },
);
const model = defineModel<string | null | undefined>({ required: true });
const { id, error, describedBy, changed } = useField(
  () => props.name,
  () => Boolean(props.hint),
  () => props.label,
);
/** Shown only near the limit. Until then a counter would just be another thing to worry about. */
const remaining = computed(() => props.maxlength - (model.value?.length ?? 0));
const isNearLimit = computed(() => remaining.value <= Math.max(50, props.maxlength * 0.1));
</script>

<template>
  <UiField :id="id" :label="label" :hint="hint" :error="error" :optional="optional">
    <textarea
      :id="id"
      v-model="model"
      :name="name"
      :rows="rows"
      :maxlength="maxlength"
      :required="!optional"
      :aria-describedby="describedBy"
      :aria-invalid="error ? true : undefined"
      class="control resize-y"
      @input="changed"
    />
    <p class="text-small text-ink-soft mt-1" aria-live="polite">
      <template v-if="isNearLimit">Još {{ formatNumber(remaining) }} znakova.</template>
    </p>
  </UiField>
</template>
