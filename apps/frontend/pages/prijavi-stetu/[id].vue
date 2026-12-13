<script setup lang="ts">
import type { OwnerProject } from '@obnovimo/shared';
import type { Ref } from 'vue';
import { MANAGED_PROJECT } from '~/composables/useManagedProject';

/** Loads the unfinished application once for all of its steps. */
definePageMeta({ key: (route) => `prijava-${String(route.params.id)}` });

const api = useApi();
const id = routeParam('id');

const { data, error, refresh } = await useAsyncData(`manage:${id}`, () => api.projects.manage(id));
if (error.value || !data.value) {
  throw toPageError(error.value ?? { statusCode: 404, message: 'Projekat ne postoji.' });
}
const project = data as Ref<OwnerProject>;

provide(MANAGED_PROJECT, {
  project,
  reload: async () => {
    await refresh();
    if (error.value) throw error.value;
  },
});

// Already sent or published: from then on the project is managed from the account.
if (!project.value.availableActions.includes('SUBMIT')) {
  await navigateTo(`/nalog/projekti/${id}`, { replace: true });
}
</script>

<template>
  <div class="shell pt-6 pb-16 lg:pt-8 lg:pb-24">
    <div class="max-w-(--container-text)">
      <NuxtPage />
    </div>
  </div>
</template>
