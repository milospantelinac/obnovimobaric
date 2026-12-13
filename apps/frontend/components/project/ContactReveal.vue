<script setup lang="ts">
import type { ProjectDetail } from '@obnovimo/shared';

defineProps<{ project: ProjectDetail }>();
const api = useApi();
</script>

<template>
  <PhoneReveal
    :contact-id="project.id"
    label="Pozovi porodicu"
    :methods="project.contact.preferredMethods"
    :load="() => api.projects.revealContact(project.id)"
  />
</template>
