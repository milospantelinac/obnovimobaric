<script setup lang="ts">
const api = useApi();
const { data: overview } = useNuxtData('admin-overview');
const { list, error, isPending, reload } = await useAdminList(
  'reports',
  ['status'],
  api.admin.reports,
);
const views = computed(() => [
  { label: 'Otvorene', query: { status: 'open,in_review' }, count: overview.value?.openReports },
  { label: 'Završene', query: { status: 'resolved,dismissed' } },
  { label: 'Sve', query: {} },
]);
</script>

<template>
  <AdminPage title="Prijave">
    <template #intro>
      Posetioci javljaju netačne podatke, zloupotrebu, opasnost ili nešto privatno što je postalo
      javno.
    </template>
    <AdminViews label="Prikaz prijava" :views="views" />
    <UiRequest :pending="isPending" :error="error" class="space-y-5" @retry="reload()">
      <template v-if="list">
        <ul v-if="list.items.length > 0" class="space-y-4">
          <AdminReportItem
            v-for="report in list.items"
            :key="report.id"
            :report="report"
            @changed="reload"
          />
        </ul>
        <UiEmpty v-else title="Nema prijava u ovom prikazu" />
        <UiPagination :page="list.page" :total-pages="list.totalPages" label="Stranice prijava" />
      </template>
    </UiRequest>
  </AdminPage>
</template>
