<script setup lang="ts">
/** A part of a page that loads by itself: waiting, failure with another try, or the content. */
defineProps<{ pending: boolean; error?: { message: string } | null | undefined }>();
const emit = defineEmits<{ retry: [] }>();
</script>

<template>
  <div>
    <UiAlert v-if="error" tone="error" title="Podaci nisu učitani.">
      <p>{{ error.message }}</p>
      <UiButton variant="secondary" class="mt-4" @click="emit('retry')">Pokušaj ponovo</UiButton>
    </UiAlert>
    <p v-else-if="pending" role="status" class="text-ink-soft py-8">Učitavanje…</p>
    <slot v-else />
  </div>
</template>
