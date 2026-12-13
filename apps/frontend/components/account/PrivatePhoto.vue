<script setup lang="ts">
import { ImageOff } from '@lucide/vue';
import type { PublicImage } from '@obnovimo/shared';

/**
 * A photograph that may not be public. The browser asks for it with the session cookie, which can
 * expire while the page is open. Then the session is renewed and the photograph asked for again.
 */
const props = defineProps<{ image: PublicImage; decorative?: boolean }>();
defineOptions({ inheritAttrs: false });

const api = useApi();
const attempt = ref(0);
const isMissing = ref(false);
const source = computed(
  () => `${imageUrl(props.image.id, 'small')}${attempt.value ? `?ponovo=${attempt.value}` : ''}`,
);

async function retry(): Promise<void> {
  if (attempt.value > 0) {
    isMissing.value = true;
    return;
  }
  await api.auth.me().catch(() => undefined);
  attempt.value += 1;
}
</script>

<template>
  <span
    v-if="isMissing"
    v-bind="$attrs"
    class="bg-sage text-ink-soft flex items-center justify-center"
  >
    <ImageOff :size="28" aria-hidden="true" />
    <span class="sr-only">Fotografija se trenutno ne može prikazati.</span>
  </span>
  <img
    v-else
    v-bind="$attrs"
    :src="source"
    :alt="decorative ? '' : image.alt"
    :width="image.width"
    :height="image.height"
    loading="lazy"
    decoding="async"
    @error="retry"
  />
</template>
