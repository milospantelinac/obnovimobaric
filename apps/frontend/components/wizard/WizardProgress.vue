<script setup lang="ts">
/** How far the application is: the same dimension line that shows how far a house is. */
const props = defineProps<{
  step: WizardStep;
  /** Without a project yet, the later steps can't be opened. */
  projectId?: string;
}>();
const index = computed(() => WIZARD_STEPS.findIndex(({ name }) => name === props.step));
</script>

<template>
  <nav aria-label="Koraci prijave">
    <p class="font-semibold">
      Korak {{ index + 1 }} od {{ WIZARD_STEPS.length
      }}<span class="text-ink-soft font-normal sm:hidden">: {{ WIZARD_STEPS[index]?.label }}</span>
    </p>
    <UiMeasure :done="index" :partial="1" :total="WIZARD_STEPS.length" class="mt-2" />
    <ol class="mt-1.5 hidden grid-cols-6 sm:grid">
      <li v-for="(item, position) in WIZARD_STEPS" :key="item.name" class="text-center">
        <NuxtLink
          v-if="projectId && item.name !== step"
          :to="`/prijavi-stetu/${projectId}/${item.name}`"
          class="link text-small flex min-h-11 items-center justify-center"
          ><span class="sr-only">{{ position + 1 }}. korak: </span>{{ item.label }}</NuxtLink
        >
        <span
          v-else
          class="text-small flex min-h-11 items-center justify-center"
          :class="item.name === step ? 'font-bold' : 'text-ink-soft'"
          :aria-current="item.name === step ? 'step' : undefined"
          >{{ item.label }}</span
        >
      </li>
    </ol>
  </nav>
</template>
