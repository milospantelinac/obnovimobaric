<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    name: string;
    label: string;
    hint?: string;
    optional?: boolean;
    type?: 'text' | 'email' | 'tel' | 'search' | 'url';
    autocomplete?: string;
    inputmode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email' | 'search' | 'url';
    maxlength?: number;
    placeholder?: string;
  }>(),
  {
    hint: undefined,
    type: 'text',
    autocomplete: undefined,
    inputmode: undefined,
    maxlength: undefined,
    placeholder: undefined,
  },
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
    <input
      :id="id"
      v-model="model"
      :name="name"
      :type="type"
      :autocomplete="autocomplete"
      :inputmode="inputmode"
      :maxlength="maxlength"
      :placeholder="placeholder"
      :required="!optional"
      :aria-describedby="describedBy"
      :aria-invalid="error ? true : undefined"
      class="control"
      @input="changed"
    />
  </UiField>
</template>
