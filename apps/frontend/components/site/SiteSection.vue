<script setup lang="ts">
/** A section of a page with its heading and, if there is more to see, a link to the rest. */
defineProps<{ title: string; more?: { label: string; to: string } }>();
const id = useId();
</script>

<template>
  <section :aria-labelledby="id" class="shell py-12 lg:py-16">
    <div class="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
      <div class="max-w-(--container-text)">
        <h2 :id="id" class="text-h2">{{ title }}</h2>
        <div v-if="$slots.intro" class="text-ink-soft mt-3"><slot name="intro" /></div>
      </div>
      <NuxtLink v-if="more" :to="more.to" class="link flex min-h-11 items-center font-semibold">{{
        more.label
      }}</NuxtLink>
    </div>
    <div class="mt-7 lg:mt-9"><slot /></div>
  </section>
</template>
