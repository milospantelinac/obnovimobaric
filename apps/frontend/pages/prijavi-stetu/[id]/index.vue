<script setup lang="ts">
const { project } = useManagedProject();

await navigateTo(`/prijavi-stetu/${project.value.id}/${nextWizardStep(project.value)}`, {
  replace: true,
});
</script>

<template>
  <p role="status">Učitavanje…</p>
</template>
