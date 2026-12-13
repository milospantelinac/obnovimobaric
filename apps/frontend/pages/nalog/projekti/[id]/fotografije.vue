<script setup lang="ts">
import { isEditable } from '@obnovimo/shared';

const { project } = useManagedProject();

usePageSeo(() => ({ title: 'Fotografije', description: 'Fotografije projekta.', noindex: true }));

const isStarted = computed(() => ['IN_PROGRESS', 'COMPLETED'].includes(project.value.status));
</script>

<template>
  <div>
    <h1 class="text-h1 mb-7 font-extrabold" tabindex="-1">Fotografije</h1>
    <PhotoManager
      v-if="isEditable(project.status)"
      :default-kind="isStarted ? 'PROGRESS' : 'BEFORE'"
      choose-kind
    />
    <p v-else>Fotografije trenutno ne mogu da se menjaju.</p>
  </div>
</template>
