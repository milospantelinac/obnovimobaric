<script setup lang="ts">
/** One part of the application on the last step, with a way to correct it. */
defineProps<{ title: string; step: WizardStep }>();
const { project } = useManagedProject();
</script>

<template>
  <section class="border-rule border-b py-4">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4">
      <h3 class="text-h4">{{ title }}</h3>
      <NuxtLink :to="`/prijavi-stetu/${project.id}/${step}`" class="link flex min-h-11 items-center"
        >Izmeni<span class="sr-only">: {{ title }}</span></NuxtLink
      >
    </div>
    <slot />
  </section>
</template>
