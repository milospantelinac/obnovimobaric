<script setup lang="ts">
/** A part of the dashboard with its own heading. */
defineProps<{ title: string; more?: { label: string; to: string } }>();
const id = useId();
</script>

<template>
  <section
    :aria-labelledby="id"
    class="border-rule rounded-surface min-w-0 border bg-white p-5 sm:p-6"
  >
    <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
      <h2 :id="id" class="text-h3">{{ title }}</h2>
      <NuxtLink v-if="more" :to="more.to" class="link text-small flex min-h-11 items-center">{{
        more.label
      }}</NuxtLink>
    </div>
    <div class="mt-4"><slot /></div>
  </section>
</template>
