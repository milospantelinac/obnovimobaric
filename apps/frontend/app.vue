<script setup lang="ts">
import interLatin from '~/assets/fonts/inter-latin.woff2?url';
import interSerbian from '~/assets/fonts/inter-serbian.woff2?url';
import manropeLatin from '~/assets/fonts/manrope-latin.woff2?url';
import manropeSerbian from '~/assets/fonts/manrope-serbian.woff2?url';

useHead({
  link: [interLatin, manropeLatin, interSerbian, manropeSerbian].map((href) => ({
    rel: 'preload',
    as: 'font',
    type: 'font/woff2',
    crossorigin: '',
    href,
  })),
});
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
