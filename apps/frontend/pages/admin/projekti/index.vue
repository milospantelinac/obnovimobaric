<script setup lang="ts">
import { Flag, FilePen, MapPin, TriangleAlert, UserRound } from '@lucide/vue';
import { formatDate, pluralize, PLURALS } from '@obnovimo/shared';

const api = useApi();
const { data: overview } = useNuxtData('admin-overview');
const { list, error, isPending, reload } = await useAdminList(
  'projects',
  ['status', 'flag', 'q'],
  api.admin.projects,
);

const views = computed(() => [
  {
    label: 'Čekaju pregled',
    query: { status: 'pending_review' },
    count: overview.value?.pendingProjects,
  },
  {
    label: 'Izmenjeni posle pregleda',
    query: { flag: 'changed' },
    count: overview.value?.changedProjects,
  },
  { label: 'Traže „hitno”', query: { flag: 'urgency' }, count: overview.value?.urgencyRequests },
  { label: 'Prijavljeni', query: { flag: 'reported' } },
  { label: 'Javni', query: { status: 'published,in_progress,completed' } },
  { label: 'Svi', query: {} },
]);
</script>

<template>
  <AdminPage title="Projekti">
    <AdminViews label="Prikaz projekata" :views="views" />
    <AdminSearch label="Naslov, mesto ili potreba" />

    <UiRequest :pending="isPending" :error="error" class="space-y-5" @retry="reload()">
      <template v-if="list">
        <p role="status" class="text-ink-soft">{{ pluralize(list.total, PLURALS.project) }}</p>
        <ul v-if="list.items.length > 0" class="space-y-4">
          <AdminCard v-for="project in list.items" :key="project.id">
            <template #state>
              <ProjectStateTag :status="project.status" :suspended="project.suspended" />
              <UiTag v-if="project.openReports > 0" :icon="Flag" tone="danger"
                >Prijave: {{ project.openReports }}</UiTag
              >
              <UiTag v-if="project.urgencyRequests > 0" :icon="TriangleAlert" tone="attention"
                >Traži „hitno”: {{ project.urgencyRequests }}</UiTag
              >
              <UiTag v-if="project.changedAfterReview" :icon="FilePen" tone="attention"
                >Izmenjen posle pregleda</UiTag
              >
            </template>
            <template #date>
              <template v-if="project.submittedAt"
                >Poslat {{ formatDate(project.submittedAt) }}</template
              ><template v-else>Započet {{ formatDate(project.createdAt) }}</template>
            </template>
            <h2 class="text-h3">
              <NuxtLink :to="`/admin/projekti/${project.id}`" class="link">{{
                project.title
              }}</NuxtLink>
            </h2>
            <ul class="text-small text-ink-soft mt-2 flex flex-wrap gap-x-6 gap-y-1">
              <li class="flex items-start gap-1.5">
                <UserRound :size="18" class="mt-0.5 shrink-0" aria-hidden="true" />
                <span
                  >{{ project.owner.displayName
                  }}<template v-if="!project.owner.emailVerified">
                    (e-pošta nije potvrđena)</template
                  ></span
                >
              </li>
              <li class="flex items-start gap-1.5">
                <MapPin :size="18" class="mt-0.5 shrink-0" aria-hidden="true" />
                {{ project.location.settlement }}
              </li>
            </ul>
          </AdminCard>
        </ul>
        <UiEmpty v-else title="Nema projekata u ovom prikazu" />
        <UiPagination :page="list.page" :total-pages="list.totalPages" label="Stranice projekata" />
      </template>
    </UiRequest>
  </AdminPage>
</template>
