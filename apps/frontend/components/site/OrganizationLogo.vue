<script setup lang="ts">
import { Building2 } from '@lucide/vue';

/** The name always stands next to it, so the picture itself needs no description. */
defineProps<{
  organization: { slug: string; hasLogo: boolean };
  /** Grows when its owner uploads a new one, because the address stays the same. */
  version?: number;
}>();
</script>

<template>
  <span
    class="border-rule rounded-surface flex shrink-0 items-center justify-center overflow-hidden border bg-white"
  >
    <img
      v-if="organization.hasLogo"
      :src="`/api/v1/organizations/${organization.slug}/logo${version ? `?v=${version}` : ''}`"
      alt=""
      width="112"
      height="112"
      loading="lazy"
      decoding="async"
      class="h-full w-full object-contain p-1.5"
    />
    <Building2 v-else :size="30" class="text-ink-soft" aria-hidden="true" />
  </span>
</template>
