<script setup lang="ts">
const props = defineProps<{
  name: string;
  label: string;
  hint?: string;
  autocomplete: 'current-password' | 'new-password';
}>();
const model = defineModel<string>({ required: true });
const { id, error, describedBy, changed } = useField(
  () => props.name,
  () => Boolean(props.hint),
  () => props.label,
);
const isVisible = ref(false);
</script>

<template>
  <UiField :id="id" :label="label" :hint="hint" :error="error">
    <div class="relative">
      <input
        :id="id"
        v-model="model"
        :name="name"
        :type="isVisible ? 'text' : 'password'"
        :autocomplete="autocomplete"
        autocapitalize="none"
        spellcheck="false"
        required
        :aria-describedby="describedBy"
        :aria-invalid="error ? true : undefined"
        class="control pr-28"
        @input="changed"
      />
      <button
        type="button"
        class="link absolute inset-y-0 right-0 px-4 font-semibold"
        :aria-controls="id"
        @click="isVisible = !isVisible"
      >
        {{ isVisible ? 'Sakrij' : 'Prikaži' }}<span class="sr-only"> lozinku</span>
      </button>
    </div>
  </UiField>
</template>
