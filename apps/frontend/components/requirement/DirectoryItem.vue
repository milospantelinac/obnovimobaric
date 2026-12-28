<script setup lang="ts">
import { MapPin, ShieldAlert } from '@lucide/vue';
import type { DirectoryRequirement } from '@obnovimo/shared';

/** One need together with the family that has it, for people who start from what they can offer. */
const props = defineProps<{ need: DirectoryRequirement }>();

const location = computed(() =>
  [props.need.project.location.settlement, props.need.project.location.area]
    .filter(Boolean)
    .join(', '),
);
const link = computed(() => `/projekti/${props.need.project.slug}#potreba-${props.need.id}`);
</script>

<template>
  <li
    class="border-rule rounded-surface grid gap-x-8 gap-y-5 border bg-white p-5 md:grid-cols-[minmax(0,1fr)_auto]"
  >
    <div class="min-w-0">
      <div class="mb-2 flex flex-wrap gap-2">
        <ArrangementTag :need="need" />
        <PriorityTag :priority="need.priority" />
      </div>
      <h3 class="text-h3">{{ need.title }}</h3>
      <p v-if="need.category.name !== need.title" class="text-small text-ink-soft mt-0.5">
        {{ need.category.name }}
      </p>
      <p v-if="remainingText(need)" class="mt-2">
        <span class="text-ink-soft">Još je potrebno:</span>
        {{ ' ' }}<strong class="figures font-bold">{{ remainingText(need) }}</strong>
      </p>
      <p v-if="need.description" class="user-text mt-2 max-w-(--container-text)">
        {{ need.description }}
      </p>
      <RequirementFacts :requirement="need" class="mt-3" />
      <p v-if="need.safetyNote" class="text-small mt-3 flex max-w-(--container-text) gap-2.5">
        <ShieldAlert :size="20" class="text-amber mt-0.5 shrink-0" aria-hidden="true" />
        {{ need.safetyNote }}
      </p>
    </div>
    <div class="border-rule border-t pt-5 md:w-60 md:border-t-0 md:border-l md:pt-0 md:pl-6">
      <p class="font-semibold">{{ need.project.title }}</p>
      <p class="text-small text-ink-soft mt-1 flex items-start gap-1.5">
        <MapPin :size="16" class="mt-1 shrink-0" aria-hidden="true" />
        {{ location }}
      </p>
      <UiButton :to="link" variant="secondary" block class="mt-3">
        Pogledajte projekat<span class="sr-only">: {{ need.title }}</span>
      </UiButton>
    </div>
  </li>
</template>
