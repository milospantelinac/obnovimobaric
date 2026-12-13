<script setup lang="ts">
import { isEditable } from '@obnovimo/shared';

const notice = useNotice();
const { project } = useManagedProject();

usePageSeo(() => ({ title: 'Podaci o šteti', description: 'Podaci o šteti.', noindex: true }));
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Podaci o šteti</h1>
    <p v-if="project.publishedAt" class="text-ink-soft mt-3 mb-7 max-w-(--container-text)">
      Izmene se odmah vide na stranici projekta, a administrator ih naknadno pregleda.
    </p>
    <ProjectDetailsForm
      v-if="isEditable(project.status)"
      submit-label="Sačuvaj izmene"
      class="mt-7 max-w-(--container-form)"
      @saved="notice.success('Izmene su sačuvane.')"
    />
    <p v-else class="mt-6">Podaci trenutno ne mogu da se menjaju.</p>
  </div>
</template>
