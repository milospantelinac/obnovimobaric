<script setup lang="ts">
import type { PublicImage } from '@obnovimo/shared';

withDefaults(
  defineProps<{
    image: PublicImage;
    /** How wide the photograph is on the page, so the browser doesn't download a larger one. */
    sizes: string;
    eager?: boolean;
    /** When the text next to the photograph already says everything. */
    decorative?: boolean;
  }>(),
  {},
);
defineOptions({ inheritAttrs: false });
</script>

<template>
  <picture>
    <source type="image/webp" :srcset="imageSrcset(image)" :sizes="sizes" />
    <img
      v-bind="$attrs"
      :src="imageUrl(image.id, 'fallback')"
      :alt="decorative ? '' : image.alt"
      :width="image.width"
      :height="image.height"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : undefined"
      decoding="async"
    />
  </picture>
</template>
