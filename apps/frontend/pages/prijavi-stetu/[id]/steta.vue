<script setup lang="ts">
const notice = useNotice();
const { project } = useManagedProject();

async function pause(): Promise<void> {
  await navigateTo('/nalog');
  notice.success('Sačuvano. Nastavite kad god želite.');
}
</script>

<template>
  <WizardFrame step="steta" title="Šta se dogodilo?">
    <template #intro>
      Ljudi lakše pomognu kada razumeju kome i zašto. Dovoljno je nekoliko rečenica.
    </template>
    <ProjectDetailsForm
      submit-label="Sačuvaj i nastavi"
      allow-unfinished
      @saved="navigateTo(`/prijavi-stetu/${project.id}/fotografije`)"
      @unfinished="pause"
    />
  </WizardFrame>
</template>
