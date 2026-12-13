<script setup lang="ts">
const { project } = useManagedProject();
const hasPhotos = computed(() => project.value.images.length > 0);
</script>

<template>
  <WizardFrame
    step="fotografije"
    title="Fotografije štete"
    :next="hasPhotos ? 'Nastavi' : 'Nastavi bez fotografija'"
    :next-variant="hasPhotos ? 'primary' : 'secondary'"
  >
    <template #intro>
      Slike pomažu majstorima da procene posao pre dolaska. Možete da ih dodate i kasnije.
    </template>
    <PhotoManager default-kind="BEFORE" />
  </WizardFrame>
</template>
