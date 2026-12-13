<script setup lang="ts">
/** Numbered steps. The order matters, so it is a real ordered list. */
defineProps<{ steps: readonly { title: string; text: string }[]; headingLevel?: 2 | 3 }>();
</script>

<template>
  <ol class="border-ink border-t-2">
    <li
      v-for="(step, index) in steps"
      :key="step.title"
      class="border-rule grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 border-b py-6 sm:grid-cols-[4rem_minmax(0,1fr)] lg:py-7"
    >
      <span
        class="font-display text-h2 text-forest figures leading-none font-extrabold"
        aria-hidden="true"
        >{{ index + 1 }}</span
      >
      <div class="max-w-(--container-text)">
        <component :is="`h${headingLevel ?? 3}`" class="text-h3">{{ step.title }}</component>
        <p class="text-ink-soft mt-1.5">{{ step.text }}</p>
        <slot :name="`step-${index + 1}`" />
      </div>
    </li>
  </ol>
</template>
