<script setup lang="ts">
usePageSeo(() => ({ title: 'Potrebne usluge', description: 'Potrebne usluge.', noindex: true }));
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Potrebne usluge</h1>
    <p class="text-lead text-ink-soft mt-3 mb-7 max-w-(--container-text)">
      Majstori, prevoz, mehanizacija i druga pomoć u radu. Kada je posao urađen, potvrdite ga.
    </p>
    <NeedManager type="SERVICE" />
  </div>
</template>
