<script setup lang="ts">
const { project } = useManagedProject();
const hasNeeds = computed(() =>
  project.value.requirements.some(
    ({ type, status }) => type === 'SERVICE' && status !== 'CANCELLED',
  ),
);
</script>

<template>
  <WizardFrame
    step="usluge"
    title="Koji radovi su potrebni?"
    :next="hasNeeds ? 'Nastavi' : 'Nastavi bez usluga'"
    :next-variant="hasNeeds ? 'primary' : 'secondary'"
  >
    <template #intro>
      Majstori, prevoz, mehanizacija ili pomoć u raščišćavanju. Ako Vam treba samo materijal,
      preskočite ovaj korak.
    </template>
    <NeedManager type="SERVICE" />
  </WizardFrame>
</template>
