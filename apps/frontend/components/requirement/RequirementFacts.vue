<script setup lang="ts">
import { formatNumber, MATERIAL_CONDITION_LABELS, type PublicRequirement } from '@obnovimo/shared';

/** The details a helper needs before calling: dimensions, scope, qualifications. */
const props = defineProps<{ requirement: PublicRequirement }>();

const facts = computed(() => {
  const { material, service } = props.requirement;
  const list: [string, string | null | undefined][] = material
    ? [
        ['Dimenzije', material.dimensions],
        ['Specifikacija', material.specifications],
        ['Stanje', MATERIAL_CONDITION_LABELS[material.condition]],
      ]
    : [
        ['Obim posla', service?.estimatedScope],
        ['Koliko traje', service?.estimatedDuration],
        ['Potrebno ljudi', service?.workersNeeded ? formatNumber(service.workersNeeded) : null],
        ['Potrebna stručnost', service?.requiredQualifications],
        ['Ograničenja zbog bezbednosti', service?.safetyRestrictions],
      ];
  return list.filter((fact): fact is [string, string] => Boolean(fact[1]));
});
</script>

<template>
  <dl
    v-if="facts.length > 0"
    class="grid gap-x-6 gap-y-1.5 sm:grid-cols-[fit-content(45%)_minmax(0,1fr)]"
  >
    <template v-for="[name, value] in facts" :key="name">
      <dt class="text-ink-soft">{{ name }}</dt>
      <dd class="user-text mb-1.5 sm:mb-0">{{ value }}</dd>
    </template>
  </dl>
</template>
