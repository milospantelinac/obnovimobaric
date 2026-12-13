<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue';
import type { OwnerProject } from '@obnovimo/shared';
import type { Ref } from 'vue';
import { MANAGED_PROJECT } from '~/composables/useManagedProject';

/** Loads one project for all of its pages below. */
definePageMeta({ key: (route) => `projekat-${String(route.params.id)}` });

const api = useApi();
const route = useRoute();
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

const base = `/nalog/projekti/${id}`;
const isOverview = computed(() => route.path.replace(/\/$/, '') === base);
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
      <NuxtLink
        :to="isOverview ? '/nalog' : base"
        class="link flex min-h-11 items-center gap-1.5 lg:hidden"
      >
        <ArrowLeft :size="20" aria-hidden="true" />
        {{ isOverview ? 'Moj nalog' : project.title }}
      </NuxtLink>
      <NuxtLink to="/nalog" class="link hidden min-h-11 items-center gap-1.5 lg:flex">
        <ArrowLeft :size="20" aria-hidden="true" />
        Moj nalog
      </NuxtLink>
    </div>

    <div class="mt-3 grid gap-x-12 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div class="hidden lg:block">
        <p class="border-ink font-display text-h4 mb-3 border-b-2 pb-3 font-bold">
          {{ project.title }}
        </p>
        <ProjectNav />
      </div>
      <div class="min-w-0">
        <NuxtPage />
      </div>
    </div>
  </div>
</template>
