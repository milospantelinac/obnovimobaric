<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';
import type { SelectGroup, SelectOption } from '~/types/ui';

const props = withDefaults(
  defineProps<{
    name: string;
    label: string;
    hint?: string;
    optional?: boolean;
    options?: SelectOption[];
    groups?: SelectGroup[];
    /** The first, empty choice. */
    placeholder?: string;
  }>(),
  { hint: undefined, options: () => [], groups: () => [], placeholder: undefined },
);
const model = defineModel<string | null | undefined>({ required: true });
const { id, error, describedBy, changed } = useField(
  () => props.name,
  () => Boolean(props.hint),
  () => props.label,
);
</script>

<template>
  <UiField :id="id" :label="label" :hint="hint" :error="error" :optional="optional">
    <div class="relative">
      <select
        :id="id"
        v-model="model"
        :name="name"
        :required="!optional"
        :aria-describedby="describedBy"
        :aria-invalid="error ? true : undefined"
        class="control appearance-none pr-12"
        @change="changed"
      >
        <option v-if="placeholder !== undefined" value="">{{ placeholder }}</option>
        <option v-for="option in options" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
        <optgroup v-for="group in groups" :key="group.label" :label="group.label">
          <option v-for="option in group.options" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </optgroup>
      </select>
      <ChevronDown
        :size="20"
        class="pointer-events-none absolute top-0 right-4 bottom-0 m-auto"
        aria-hidden="true"
      />
    </div>
  </UiField>
</template>
