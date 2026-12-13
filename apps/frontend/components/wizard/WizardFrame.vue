<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue';

/** One step: where we are, what is asked, and the way back and forward. */
const props = defineProps<{
  step: WizardStep;
  title: string;
  /** For steps that save by themselves. Forms have their own button. */
  next?: string;
  nextVariant?: 'primary' | 'secondary';
}>();
const { project } = useManagedProject();

const index = computed(() => WIZARD_STEPS.findIndex(({ name }) => name === props.step));
const address = (offset: -1 | 1): string | null => {
  const step = WIZARD_STEPS[index.value + offset];
  return step ? `/prijavi-stetu/${project.value.id}/${step.name}` : null;
};
const previous = computed(() => address(-1));
const following = computed(() => address(1));

usePageSeo(() => ({ title: props.title, description: 'Prijava štete.', noindex: true }));
</script>

<template>
  <div>
    <WizardProgress :step="step" :project-id="project.id" />
    <h1 class="text-h1 mt-8 font-extrabold" tabindex="-1">{{ title }}</h1>
    <div v-if="$slots.intro" class="text-lead text-ink-soft mt-3"><slot name="intro" /></div>
    <div class="mt-7"><slot /></div>

    <div
      class="border-rule mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t pt-6"
    >
      <NuxtLink
        v-if="previous"
        :to="previous"
        class="link flex min-h-12 items-center gap-1.5 font-semibold"
      >
        <ArrowLeft :size="20" aria-hidden="true" />
        Nazad
      </NuxtLink>
      <span v-else />
      <UiButton
        v-if="next && following"
        :to="following"
        size="lg"
        :variant="nextVariant ?? 'primary'"
        >{{ next }}</UiButton
      >
    </div>
    <p class="text-small text-ink-soft mt-6">
      Sve što sačuvate čeka Vas na
      <NuxtLink to="/nalog" class="link">Vašem nalogu</NuxtLink>. Možete da zastanete i nastavite
      drugog dana.
    </p>
  </div>
</template>
