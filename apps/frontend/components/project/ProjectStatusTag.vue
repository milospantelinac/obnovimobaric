<script setup lang="ts">
import { CircleCheck, Hammer, HandHelping } from '@lucide/vue';
import { PUBLIC_PROJECT_STATUS_LABELS, type PublicProjectStatus } from '@obnovimo/shared';

defineProps<{ status: PublicProjectStatus }>();
const ICONS = { PUBLISHED: HandHelping, IN_PROGRESS: Hammer, COMPLETED: CircleCheck };
</script>

<template>
  <UiTag :icon="ICONS[status]" :tone="status === 'COMPLETED' ? 'good' : 'plain'">
    {{ PUBLIC_PROJECT_STATUS_LABELS[status] }}
  </UiTag>
</template>
