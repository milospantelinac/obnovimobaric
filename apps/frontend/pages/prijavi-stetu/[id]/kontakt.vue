<script setup lang="ts">
import type { ProjectContactInput } from '@obnovimo/shared/schemas';

const api = useApi();
const { project } = useManagedProject();
const { data: profile } = await useAsyncData('profile', () => api.users.me().catch(() => null));

async function save(contact: ProjectContactInput): Promise<void> {
  project.value = await api.projects.updateContact(project.value.id, contact);
}
</script>

<template>
  <WizardFrame step="kontakt" title="Ko prima pomoć?">
    <template #intro>
      Ime će videti ljudi koji žele da pomognu. Telefon samo ako to izričito dozvolite.
    </template>
    <ProjectContactForm
      :contact="project.contact"
      :known-phone="profile?.phone ?? null"
      submit-label="Sačuvaj i nastavi"
      :save="save"
      @saved="navigateTo(`/prijavi-stetu/${project.id}/steta`)"
    />
  </WizardFrame>
</template>
