<script setup lang="ts">
import { CircleCheck, CircleMinus, Contrast, HandHelping } from '@lucide/vue';
import { REQUIREMENT_STATUS_LABELS, type RequirementStatus } from '@obnovimo/shared';

defineProps<{ status: RequirementStatus }>();
const ICONS = {
  OPEN: HandHelping,
  PARTIALLY_FULFILLED: Contrast,
  FULFILLED: CircleCheck,
  CANCELLED: CircleMinus,
};
</script>

<template>
  <UiTag :icon="ICONS[status]" :tone="status === 'FULFILLED' ? 'good' : 'plain'">
    {{ REQUIREMENT_STATUS_LABELS[status] }}
  </UiTag>
</template>
