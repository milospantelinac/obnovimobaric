<script setup lang="ts">
import { Phone } from '@lucide/vue';

/**
 * On a phone the contact section scrolls away while people read. This bar keeps the way back to it
 * within reach of a thumb. It leads to the section instead of calling, so nothing happens by accident.
 */
const isVisible = ref(false);
let observer: IntersectionObserver | null = null;

onMounted(() => {
  const section = document.getElementById('kontakt');
  if (!section || !('IntersectionObserver' in window)) return;
  observer = new IntersectionObserver(([entry]) => {
    // Only below the section: before it, the button is about to appear anyway.
    isVisible.value = Boolean(entry && !entry.isIntersecting && entry.boundingClientRect.top < 0);
  });
  observer.observe(section);
  document.documentElement.classList.add('has-call-bar');
});
onBeforeUnmount(() => {
  observer?.disconnect();
  document.documentElement.classList.remove('has-call-bar');
});

function goToContact(): void {
  const section = document.getElementById('kontakt');
  section?.scrollIntoView({ block: 'center' });
  section?.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true });
}
</script>

<template>
  <div
    v-if="isVisible"
    class="call-bar border-ink bg-paper fixed inset-x-0 bottom-0 z-20 border-t-2 p-3 lg:hidden"
  >
    <UiButton block @click="goToContact">
      <template #icon><Phone :size="20" aria-hidden="true" /></template>
      Kontakt porodice
    </UiButton>
  </div>
</template>
