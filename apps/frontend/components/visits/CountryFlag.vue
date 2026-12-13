<script setup lang="ts">
import { Globe } from '@lucide/vue';

/** A country as its flag. The name is there for screen readers, and appears under the pointer. */
const props = defineProps<{ code: string | null }>();
const isMissing = ref(false);
watch(
  () => props.code,
  () => {
    isMissing.value = false;
  },
);
const name = computed(() => countryName(props.code));
</script>

<template>
  <img
    v-if="code && !isMissing"
    :src="`/flags/${code.toLowerCase()}.svg`"
    :alt="name"
    :title="name"
    width="32"
    height="24"
    loading="lazy"
    decoding="async"
    class="border-rule h-6 w-8 shrink-0 border"
    @error="isMissing = true"
  />
  <span v-else :title="name" class="flex h-6 w-8 shrink-0 items-center justify-center">
    <Globe :size="20" class="text-ink-soft" aria-hidden="true" />
    <span class="sr-only">{{ name }}</span>
  </span>
</template>
