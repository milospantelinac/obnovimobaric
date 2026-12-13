<script setup lang="ts">
import {
  CalendarCheck,
  CircleCheck,
  CircleSlash,
  MailOpen,
  MessageSquareText,
  Undo2,
} from '@lucide/vue';
import { OFFER_STATUS_LABELS, type OfferStatus } from '@obnovimo/shared';

/** The same offer is "new" for the family that received it and "sent" for the person who wrote it. */
const props = defineProps<{ status: OfferStatus; received?: boolean }>();

const ICONS = {
  SUBMITTED: MessageSquareText,
  ACCEPTED: MailOpen,
  SCHEDULED: CalendarCheck,
  FULFILLED: CircleCheck,
  DECLINED: CircleSlash,
  CANCELLED: Undo2,
};
const label = computed(() =>
  props.received && props.status === 'SUBMITTED' ? 'Nova' : OFFER_STATUS_LABELS[props.status],
);
const tone = computed(() => {
  if (props.status === 'SUBMITTED' && props.received) return 'attention';
  return ['ACCEPTED', 'SCHEDULED', 'FULFILLED'].includes(props.status) ? 'good' : 'plain';
});
</script>

<template>
  <UiTag :icon="ICONS[status]" :tone="tone">{{ label }}</UiTag>
</template>
