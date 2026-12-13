<script setup lang="ts">
const { project } = useManagedProject();
const hasNeeds = computed(() =>
  project.value.requirements.some(
    ({ type, status }) => type === 'MATERIAL' && status !== 'CANCELLED',
  ),
);
</script>

<template>
  <WizardFrame
    step="materijal"
    title="Koji materijal Vam treba?"
    :next="hasNeeds ? 'Nastavi' : 'Nastavi bez materijala'"
    :next-variant="hasNeeds ? 'primary' : 'secondary'"
  >
    <template #intro>
      Upišite svaku stvar posebno, sa količinom. Ako niste sigurni koliko, upišite procenu, a
      kasnije je ispravite.
    </template>
    <NeedManager type="MATERIAL" />
  </WizardFrame>
</template>
