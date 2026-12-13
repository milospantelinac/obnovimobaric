<script setup lang="ts">
import { Clock, FileText, Monitor, Smartphone, Tablet } from '@lucide/vue';
import {
  type AdminVisit,
  formatDateTime,
  VISIT_DEVICE_LABELS,
  VISIT_SOURCE_LABELS,
} from '@obnovimo/shared';

/** Everything that one device opened without a long break. */
defineProps<{ visit: AdminVisit }>();
const ICONS = { MOBILE: Smartphone, TABLET: Tablet, DESKTOP: Monitor };
</script>

<template>
  <li class="border-rule rounded-surface min-w-0 border bg-white p-4">
    <div class="flex items-center gap-3">
      <CountryFlag :code="visit.country" />
      <p class="figures break-long min-w-0 font-semibold">{{ visit.ipAddress }}</p>
    </div>
    <p class="mt-3">
      <span class="text-ink-soft">Izvor:</span>
      {{ ' ' }}<strong class="font-semibold">{{ VISIT_SOURCE_LABELS[visit.source] }}</strong>
      <span v-if="visit.referrer && visit.source === 'OTHER'" class="break-long"
        >, {{ visit.referrer }}</span
      >
    </p>
    <ul class="text-small mt-2 space-y-1.5">
      <li class="flex gap-2">
        <component
          :is="ICONS[visit.device]"
          :size="18"
          class="text-forest mt-0.5 shrink-0"
          aria-hidden="true"
        />
        <span
          >{{ VISIT_DEVICE_LABELS[visit.device] }}, {{ visit.browser }}, {{ visit.system }}</span
        >
      </li>
      <li class="flex gap-2">
        <FileText :size="18" class="text-forest mt-0.5 shrink-0" aria-hidden="true" />
        <span class="break-long min-w-0"
          >{{ visit.landingPath }}
          <span class="text-ink-soft">(otvoreno strana: {{ visit.pageViews }})</span></span
        >
      </li>
      <li class="flex gap-2">
        <Clock :size="18" class="text-forest mt-0.5 shrink-0" aria-hidden="true" />
        {{ formatDateTime(visit.startedAt) }}
      </li>
    </ul>
  </li>
</template>
