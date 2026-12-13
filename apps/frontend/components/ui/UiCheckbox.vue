<script setup lang="ts">
import { CircleAlert } from '@lucide/vue';

const props = defineProps<{
  name: string;
  label?: string;
  hint?: string;
  required?: boolean;
}>();
const model = defineModel<boolean>({ required: true });
const { id, error, describedBy, changed } = useField(
  () => props.name,
  () => Boolean(props.hint),
);
</script>

<template>
  <div>
    <div class="flex gap-3">
      <input
        :id="id"
        v-model="model"
        :name="name"
        type="checkbox"
        :required="required"
        :aria-describedby="describedBy"
        :aria-invalid="error ? true : undefined"
        class="tick mt-0.5 shrink-0"
        @change="changed"
      />
      <label :for="id" class="min-w-0"
        ><slot>{{ label }}</slot></label
      >
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="text-small text-ink-soft mt-1 pl-9">{{ hint }}</p>
    <p v-if="error" :id="`${id}-error`" class="text-danger mt-2 flex gap-2 font-medium">
      <CircleAlert :size="20" class="mt-1 shrink-0" aria-hidden="true" />
      <span><span class="sr-only">Greška: </span>{{ error }}</span>
    </p>
  </div>
</template>
