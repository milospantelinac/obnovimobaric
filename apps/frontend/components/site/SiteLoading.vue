<script setup lang="ts">
/** On a slow connection, shows that the click was noticed and the next page is on its way. */
const { isLoading } = useLoadingIndicator({ throttle: 250 });
</script>

<template>
  <div role="status" class="pointer-events-none fixed inset-x-0 top-0 z-50">
    <div v-if="isLoading" class="bg-amber loading-bar h-1">
      <span class="sr-only">Učitavanje</span>
    </div>
  </div>
</template>
