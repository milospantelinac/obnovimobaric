<script setup lang="ts">
import { ShieldAlert } from '@lucide/vue';
import {
  formatQuantity,
  type PublicImage,
  type PublicRequirement,
  quantityPercent,
} from '@obnovimo/shared';

const props = defineProps<{
  requirement: PublicRequirement;
  /** Photographs that the family attached to this need. */
  images: PublicImage[];
}>();
const emit = defineEmits<{ offer: [] }>();

const isOutstanding = computed(
  () => props.requirement.status === 'OPEN' || props.requirement.status === 'PARTIALLY_FULFILLED',
);
const quantities = computed(() => {
  const { requiredQuantity, remainingQuantity, confirmedQuantity, unit } = props.requirement;
  if (requiredQuantity === null || remainingQuantity === null || unit === null) return null;
  return {
    required: formatQuantity(requiredQuantity, unit),
    confirmed: formatQuantity(confirmedQuantity, unit),
    remaining: formatQuantity(remainingQuantity, unit),
    done: confirmedQuantity,
    total: requiredQuantity,
    percent: quantityPercent(confirmedQuantity, requiredQuantity),
  };
});
</script>

<template>
  <li
    :id="`potreba-${requirement.id}`"
    class="border-rule rounded-surface flex flex-col border p-5"
    :class="isOutstanding ? 'bg-white' : 'bg-sage'"
  >
    <div class="flex flex-wrap gap-2">
      <RequirementStatus :status="requirement.status" />
      <ArrangementTag :need="requirement" />
      <PriorityTag v-if="isOutstanding" :priority="requirement.priority" />
    </div>
    <h4 class="text-h3 mt-3">{{ requirement.title }}</h4>
    <!-- Many families keep the name of the category as the name of what they need. -->
    <p
      v-if="requirement.category.name !== requirement.title"
      class="text-small text-ink-soft mt-0.5"
    >
      {{ requirement.category.name }}
    </p>
    <p v-if="requirement.description" class="user-text mt-3">
      {{ requirement.description }}
    </p>

    <div v-if="quantities" class="mt-4">
      <!-- Each number stands at its own end of the bar: what has arrived, and what is missing. -->
      <dl class="figures flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <dt class="text-small text-ink-soft">Potvrđeno:</dt>
          <dd class="text-forest text-h4 font-bold">{{ quantities.confirmed }}</dd>
        </div>
        <div v-if="isOutstanding" class="ml-auto text-right">
          <dt class="text-small text-ink-soft">Još potrebno:</dt>
          <dd class="text-h4 font-bold">{{ quantities.remaining }}</dd>
        </div>
      </dl>
      <UiMeasure :done="quantities.done" :total="quantities.total" class="mt-2" />
      <p class="figures text-small text-ink-soft mt-1.5 flex justify-between gap-x-6">
        <span>Ukupno: {{ quantities.required }}</span>
        <span v-if="quantities.percent > 0">{{ quantities.percent }}%</span>
      </p>
    </div>

    <RequirementFacts :requirement="requirement" class="mt-4" />

    <ul v-if="images.length > 0" class="mt-4 flex flex-wrap gap-2">
      <li v-for="image in images" :key="image.id">
        <a :href="imageUrl(image.id, 'large')" target="_blank" rel="noopener">
          <UiPhoto :image="image" sizes="9rem" class="bg-sage h-24 w-36 object-cover" />
          <span class="sr-only">(otvara se u novoj kartici)</span>
        </a>
      </li>
    </ul>

    <p v-if="requirement.safetyNote && isOutstanding" class="text-small mt-4 flex gap-2.5">
      <ShieldAlert :size="20" class="text-amber mt-0.5 shrink-0" aria-hidden="true" />
      {{ requirement.safetyNote }}
    </p>

    <!-- At the lower edge, so that buttons of cards next to each other stand in one line. -->
    <div v-if="isOutstanding" class="mt-auto pt-5">
      <p v-if="requirement.arrangement === 'FULL'" class="text-small text-ink-soft mb-3">
        Porodica se već dogovorila sa nekim, ali pomoć još nije stigla.
      </p>
      <UiButton variant="secondary" block @click="emit('offer')">
        Mogu da pomognem<span class="sr-only">: {{ requirement.title }}</span>
      </UiButton>
    </div>
  </li>
</template>
