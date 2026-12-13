<script setup lang="ts">
/** An empty list says why it is empty and what can be done next. */
defineProps<{ title: string }>();
</script>

<template>
  <div class="border-field rounded-surface border border-dashed px-5 py-8 sm:px-8 sm:py-10">
    <p class="font-display text-h3 font-bold">{{ title }}</p>
    <div class="text-ink-soft mt-2 max-w-(--container-text) space-y-4"><slot /></div>
  </div>
</template>
