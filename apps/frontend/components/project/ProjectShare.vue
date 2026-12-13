<script setup lang="ts">
import { Share2 } from '@lucide/vue';

const props = defineProps<{ title: string; url: string; isCompleted: boolean }>();

// Known only in the browser, so the button appears after the page is ready.
const canShare = ref(false);
onMounted(() => {
  canShare.value = typeof navigator.share === 'function';
});

const text = computed(() => `${props.title} ${props.url}`);
const links = computed(() => [
  {
    label: 'Facebook',
    href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(props.url)}`,
  },
  { label: 'Viber', href: `viber://forward?text=${encodeURIComponent(text.value)}` },
  { label: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(text.value)}` },
]);

async function share(): Promise<void> {
  try {
    await navigator.share({ title: props.title, url: props.url });
  } catch {
    // The person closed the window. There is nothing to report.
  }
}
</script>

<template>
  <section aria-labelledby="share-title">
    <h2 id="share-title" class="text-h4">Podelite projekat</h2>
    <p v-if="!isCompleted" class="text-small text-ink-soft mt-1">
      Možda neko koga poznajete ima baš ono što nedostaje.
    </p>
    <UiButton v-if="canShare" variant="secondary" block class="mt-4" @click="share">
      <template #icon><Share2 :size="20" aria-hidden="true" /></template>
      Podeli
    </UiButton>
    <ul class="mt-2 flex flex-wrap gap-x-5">
      <li v-for="link in links" :key="link.label">
        <a
          :href="link.href"
          target="_blank"
          rel="noopener noreferrer"
          class="link flex min-h-11 items-center font-semibold"
          >{{ link.label }}</a
        >
      </li>
    </ul>
    <UiCopy :text="url" label="Kopiraj link" class="mt-2" />
  </section>
</template>
