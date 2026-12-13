<script setup lang="ts">
import { formatNumber, parseQuantity } from '@obnovimo/shared';

/** Accepts "2,5" and "1.250", the way people here write numbers. */
const props = withDefaults(
  defineProps<{
    name: string;
    label: string;
    hint?: string;
    optional?: boolean;
    suffix?: string;
  }>(),
  { hint: undefined, suffix: undefined },
);
const model = defineModel<number | null | undefined>({ required: true });
const { id, error, describedBy, changed } = useField(
  () => props.name,
  () => Boolean(props.hint),
  () => props.label,
);

const text = ref(toText(model.value));

function toText(value: number | null | undefined): string {
  return value === null || value === undefined || Number.isNaN(value) ? '' : formatNumber(value);
}

// The value can change from outside, for example when somebody presses "Sve je stiglo".
watch(model, (value) => {
  if (parseQuantity(text.value) !== value && !Number.isNaN(value)) text.value = toText(value);
});

function onInput(): void {
  changed();
  // NaN keeps "typed, but not a number" apart from "left empty".
  model.value = text.value.trim() === '' ? null : (parseQuantity(text.value) ?? Number.NaN);
}
</script>

<template>
  <UiField :id="id" :label="label" :hint="hint" :error="error" :optional="optional">
    <div class="flex items-center gap-3">
      <input
        :id="id"
        v-model="text"
        :name="name"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        maxlength="14"
        :required="!optional"
        :aria-describedby="describedBy"
        :aria-invalid="error ? true : undefined"
        class="control figures max-w-40"
        @input="onInput"
      />
      <span v-if="suffix">{{ suffix }}</span>
      <slot />
    </div>
  </UiField>
</template>
