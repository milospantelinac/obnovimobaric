<script setup lang="ts">
import { AUDIT_ACTION_LABELS, formatDateTime } from '@obnovimo/shared';
import { FILTER_KEY } from '~/composables/useFilterForm';

/** Who did what, and when. Entries can't be changed or deleted, not even by administrators. */
const api = useApi();
const FILTERS = ['action', 'entityId', 'actorId'] as const;
const { draft, apply } = useFilterForm(FILTERS);
const { list, error, isPending, reload } = await useAdminList(
  'audit-log',
  FILTERS,
  api.admin.auditLog,
);
provide(FILTER_KEY, true);

const actions = Object.entries(AUDIT_ACTION_LABELS).map(([value, label]) => ({ value, label }));

/** Entries outlive what they are about. */
const DELETED: Readonly<Record<string, string>> = {
  Project: 'Projekat je u međuvremenu obrisan.',
  User: 'Nalog je u međuvremenu obrisan.',
  Organization: 'Profil je u međuvremenu obrisan.',
  HelpProvider: 'Ponuda pomoći je u međuvremenu obrisana.',
};
</script>

<template>
  <AdminPage title="Dnevnik">
    <template #intro>
      Sve važne radnje administratora. Upisi ne mogu da se menjaju ni da se obrišu.
    </template>

    <form role="search" class="flex flex-wrap items-end gap-3" @submit.prevent="apply">
      <div class="w-full sm:w-96">
        <UiSelect
          v-model="draft.action"
          name="action"
          label="Radnja"
          placeholder="Sve radnje"
          :options="actions"
        />
      </div>
      <UiButton type="submit" variant="secondary">Prikaži</UiButton>
    </form>

    <UiRequest :pending="isPending" :error="error" class="space-y-5" @retry="reload()">
      <template v-if="list">
        <ul v-if="list.items.length > 0" class="space-y-3">
          <AdminCard v-for="entry in list.items" :key="entry.id">
            <template #state>
              <p class="font-semibold">{{ AUDIT_ACTION_LABELS[entry.action] ?? entry.action }}</p>
            </template>
            <template #date
              >{{ formatDateTime(entry.createdAt) }} · {{ entry.actor ?? 'Server' }}</template
            >
            <NuxtLink
              v-if="entry.projectId"
              :to="`/admin/projekti/${entry.projectId}`"
              class="link inline-flex min-h-11 items-center"
              >{{ entry.subject }}</NuxtLink
            >
            <p v-else-if="entry.subject">{{ entry.subject }}</p>
            <p v-else-if="entry.entityId && DELETED[entry.entityType]" class="text-ink-soft">
              {{ DELETED[entry.entityType] }}
            </p>
          </AdminCard>
        </ul>
        <UiEmpty v-else title="Nema upisa" />
        <UiPagination :page="list.page" :total-pages="list.totalPages" label="Stranice dnevnika" />
      </template>
    </UiRequest>
  </AdminPage>
</template>
