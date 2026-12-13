<script setup lang="ts">
usePageSeo(() => ({
  title: 'Potreban materijal',
  description: 'Potreban materijal.',
  noindex: true,
}));
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Potreban materijal</h1>
    <p class="text-lead text-ink-soft mt-3 mb-7 max-w-(--container-text)">
      Sve što Vam treba za obnovu. Kada nešto stigne, makar i samo deo, potvrdite prijem.
    </p>
    <NeedManager type="MATERIAL" />
  </div>
</template>
