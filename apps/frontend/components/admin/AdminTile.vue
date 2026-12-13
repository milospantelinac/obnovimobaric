<script setup lang="ts">
import type { Component } from 'vue';

/** One number. With an address, the whole tile leads to what it counts. */
defineProps<{ label: string; value: string; hint?: string; icon?: Component; to?: string }>();
</script>

<template>
  <div
    class="border-rule rounded-surface relative border bg-white p-5"
    :class="{ 'group hover:border-forest': to }"
  >
    <dt class="text-small flex items-start justify-between gap-3">
      <NuxtLink
        v-if="to"
        :to="to"
        class="underline-offset-4 group-hover:underline after:absolute after:inset-0"
        >{{ label }}</NuxtLink
      >
      <template v-else>{{ label }}</template>
      <component
        :is="icon"
        v-if="icon"
        :size="20"
        class="text-forest shrink-0"
        aria-hidden="true"
      />
    </dt>
    <dd class="font-display text-h2 mt-1 font-extrabold">{{ value }}</dd>
    <dd v-if="hint" class="text-small text-ink-soft mt-1">{{ hint }}</dd>
  </div>
</template>
