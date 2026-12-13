<script setup lang="ts">
import { ArrowUp, TriangleAlert } from '@lucide/vue';
import { type Priority, PRIORITY_LABELS } from '@obnovimo/shared';

/** Only what stands out is marked. If everything had a label, none of them would mean anything. */
defineProps<{ priority: Priority }>();
</script>

<template>
  <UiTag v-if="priority === 'URGENT'" :icon="TriangleAlert" tone="strong">
    {{ PRIORITY_LABELS.URGENT }}
  </UiTag>
  <UiTag v-else-if="priority === 'HIGH'" :icon="ArrowUp" tone="attention">
    {{ PRIORITY_LABELS.HIGH }}
  </UiTag>
</template>
