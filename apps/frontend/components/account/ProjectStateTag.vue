<script setup lang="ts">
import {
  Archive,
  CircleCheck,
  CircleSlash,
  Clock,
  EyeOff,
  Hammer,
  HandHelping,
  PencilLine,
  PencilRuler,
} from '@lucide/vue';
import { PROJECT_STATUS_LABELS, type ProjectStatus } from '@obnovimo/shared';

/** The status as its owner and administrators see it, with more detail than visitors get. */
const props = defineProps<{ status: ProjectStatus; suspended?: boolean }>();

const ICONS = {
  DRAFT: PencilRuler,
  PENDING_REVIEW: Clock,
  CHANGES_REQUESTED: PencilLine,
  PUBLISHED: HandHelping,
  IN_PROGRESS: Hammer,
  COMPLETED: CircleCheck,
  UNPUBLISHED: EyeOff,
  REJECTED: CircleSlash,
  ARCHIVED: Archive,
};
const tone = computed(() => {
  if (props.suspended || props.status === 'CHANGES_REQUESTED') return 'attention';
  return ['PUBLISHED', 'IN_PROGRESS', 'COMPLETED'].includes(props.status) ? 'good' : 'plain';
});
</script>

<template>
  <UiTag :icon="ICONS[status]" :tone="tone">{{
    suspended ? 'Obustavljen' : PROJECT_STATUS_LABELS[status]
  }}</UiTag>
</template>
