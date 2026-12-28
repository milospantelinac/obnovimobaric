<script setup lang="ts">
import { Handshake } from '@lucide/vue';
import { type Arrangement, formatQuantity, type MeasurementUnit } from '@obnovimo/shared';

/** Somebody has already agreed to bring this, so that two people don't bring the same thing. */
defineProps<{
  need: {
    arrangement: Arrangement;
    arrangedQuantity: number | null;
    unit: MeasurementUnit | null;
  };
}>();
</script>

<template>
  <UiTag v-if="need.arrangement !== 'NONE'" :icon="Handshake" tone="good">
    <template v-if="need.arrangement === 'FULL'">Dogovoreno</template>
    <template v-else-if="need.arrangedQuantity !== null && need.unit"
      >Dogovoreno {{ formatQuantity(need.arrangedQuantity, need.unit) }}</template
    >
    <template v-else>Delimično dogovoreno</template>
  </UiTag>
</template>
