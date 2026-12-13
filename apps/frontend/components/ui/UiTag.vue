<script setup lang="ts">
import type { Component } from 'vue';

/** A status in words, always with its own icon, so that it doesn't depend on colour. */
defineProps<{ icon: Component; tone?: 'plain' | 'good' | 'attention' | 'strong' | 'danger' }>();

const TONES = {
  plain: 'border-field bg-white text-ink',
  good: 'border-forest bg-sage text-forest-dark',
  attention: 'border-amber bg-amber-soft text-amber',
  strong: 'border-amber bg-amber text-white',
  danger: 'border-danger bg-danger-soft text-danger',
};
</script>

<template>
  <span
    class="text-small inline-flex items-center gap-1.5 rounded-full border py-0.5 pr-3 pl-2 font-semibold"
    :class="TONES[tone ?? 'plain']"
  >
    <component :is="icon" :size="16" class="shrink-0" aria-hidden="true" />
    <slot />
  </span>
</template>
