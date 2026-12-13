<script setup lang="ts">
import { CircleCheck, CircleSlash, Clock, Flag } from '@lucide/vue';
import {
  type AdminReport,
  formatDateTime,
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
  type ReportStatus,
} from '@obnovimo/shared';

/** What a visitor reported, and what was done about it. */
const props = defineProps<{ report: AdminReport; withoutSubject?: boolean }>();
const emit = defineEmits<{ changed: [] }>();

const api = useApi();
const { isRunning, run } = useAction();
const closing = ref<'RESOLVED' | 'DISMISSED' | null>(null);
const ICONS = { OPEN: Flag, IN_REVIEW: Clock, RESOLVED: CircleCheck, DISMISSED: CircleSlash };
const TONES = {
  OPEN: 'danger',
  IN_REVIEW: 'attention',
  RESOLVED: 'good',
  DISMISSED: 'plain',
} as const;
const isOpen = computed(() => ['OPEN', 'IN_REVIEW'].includes(props.report.status));

function mark(status: ReportStatus, done: string): Promise<boolean> {
  return run(async () => {
    await api.admin.updateReport(props.report.id, {
      status,
      resolution: props.report.resolution ?? '',
    });
    emit('changed');
  }, done);
}
async function finish(resolution: string): Promise<void> {
  if (!closing.value) return;
  await api.admin.updateReport(props.report.id, { status: closing.value, resolution });
  emit('changed');
}
</script>

<template>
  <AdminCard :quiet="!isOpen">
    <template #state>
      <UiTag :icon="ICONS[report.status]" :tone="TONES[report.status]">{{
        REPORT_STATUS_LABELS[report.status]
      }}</UiTag>
      <span v-if="report.handledBy" class="text-small text-ink-soft">{{ report.handledBy }}</span>
    </template>
    <template #date>{{ formatDateTime(report.createdAt) }}</template>

    <component :is="withoutSubject ? 'h3' : 'h2'" class="text-h4">{{
      REPORT_REASON_LABELS[report.reason]
    }}</component>
    <p
      v-if="!withoutSubject && (report.project || report.organization || report.provider)"
      class="mt-1"
    >
      <NuxtLink v-if="report.project" :to="`/admin/projekti/${report.project.id}`" class="link"
        >Projekat: {{ report.project.title }}</NuxtLink
      >
      <NuxtLink
        v-else-if="report.organization"
        :to="`/organizacije/${report.organization.slug}`"
        class="link"
        >Organizacija: {{ report.organization.name }}</NuxtLink
      >
      <NuxtLink
        v-else-if="report.provider"
        :to="{ path: '/admin/ponudjaci', query: { q: report.provider.name } }"
        class="link"
        >Ponuda pomoći: {{ report.provider.name }}</NuxtLink
      >
    </p>
    <p class="user-text mt-2 max-w-(--container-text)">{{ report.description }}</p>
    <p v-if="report.reporterContact" class="mt-2">
      <span class="text-ink-soft">Kontakt:</span> {{ report.reporterContact }}
    </p>
    <p v-if="report.resolution" class="user-text mt-2 max-w-(--container-text)">
      <span class="text-ink-soft">Preduzeto:</span> {{ report.resolution }}
    </p>

    <template #actions>
      <template v-if="isOpen">
        <button
          v-if="report.status === 'OPEN'"
          type="button"
          class="link min-h-11"
          :disabled="isRunning"
          @click="mark('IN_REVIEW', 'Prijava je označena kao uzeta u rad.')"
        >
          Uzmi u rad
        </button>
        <button type="button" class="link min-h-11 font-semibold" @click="closing = 'RESOLVED'">
          Rešeno
        </button>
        <button type="button" class="link min-h-11" @click="closing = 'DISMISSED'">
          Nije osnovana
        </button>
      </template>
      <button
        v-else
        type="button"
        class="link min-h-11"
        :disabled="isRunning"
        @click="mark('OPEN', 'Prijava je ponovo otvorena.')"
      >
        Ponovo otvori
      </button>
    </template>

    <UiReason
      v-if="closing"
      :title="closing === 'RESOLVED' ? 'Prijava je rešena' : 'Prijava nije osnovana'"
      :label="closing === 'RESOLVED' ? 'Šta je preduzeto?' : 'Zašto nije osnovana?'"
      hint="Vide samo administratori."
      field="resolution"
      :initial="report.resolution ?? ''"
      confirm-label="Sačuvaj"
      :action="finish"
      done="Prijava je završena."
      @close="closing = null"
    />
  </AdminCard>
</template>
