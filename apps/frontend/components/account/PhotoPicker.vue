<script setup lang="ts">
import { ImagePlus } from '@lucide/vue';
import { ACCEPTED_IMAGE_TYPES } from '@obnovimo/shared';

/** The button that opens the gallery or the camera of a phone. */
defineProps<{ label: string; secondary?: boolean; single?: boolean }>();
const emit = defineEmits<{ pick: [files: File[]] }>();
const id = useId();

function onChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  // Otherwise choosing the same photograph again would do nothing.
  input.value = '';
  if (files.length > 0) emit('pick', files);
}
</script>

<template>
  <div class="relative inline-flex">
    <!-- The real field lies over its label, so it can be reached with a keyboard and a screen reader. -->
    <input
      :id="id"
      type="file"
      :multiple="!single"
      :accept="ACCEPTED_IMAGE_TYPES.join(',')"
      class="peer absolute inset-0 w-full cursor-pointer opacity-0"
      @change="onChange"
    />
    <label
      :for="id"
      class="rounded-control peer-focus-visible:outline-forest-dark text-lead inline-flex min-h-14 items-center justify-center gap-2.5 border-2 px-6 py-3 leading-snug font-semibold peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2"
      :class="
        secondary
          ? 'border-forest text-forest peer-hover:bg-sage'
          : 'border-forest bg-forest peer-hover:bg-forest-dark text-white'
      "
    >
      <ImagePlus :size="22" aria-hidden="true" />
      {{ label }}
    </label>
  </div>
</template>
