<script setup lang="ts">
/** The beginning of every page in the administration. */
const props = defineProps<{ title: string }>();

usePageSeo(() => ({ title: props.title, description: 'Administracija.', noindex: true }));
</script>

<template>
  <div>
    <h1 class="text-h2 font-extrabold" tabindex="-1">{{ title }}</h1>
    <div v-if="$slots.intro" class="text-ink-soft mt-2 max-w-(--container-text)">
      <slot name="intro" />
    </div>
    <div class="mt-6 space-y-6"><slot /></div>
  </div>
</template>
