<script setup lang="ts">
import type { SafetyAssessmentStatus } from '@obnovimo/shared';

defineProps<{ status: SafetyAssessmentStatus }>();
</script>

<template>
  <UiAlert
    v-if="status === 'REQUIRED'"
    tone="warning"
    title="Potrebna je stručna procena bezbednosti"
  >
    <p>
      Ne ulazite u objekat i ne počinjite radove dok ga ne pregleda ovlašćeno stručno lice i dok
      nadležne službe ne dozvole pristup.
      <NuxtLink to="/bezbednost" class="link">Pravila bezbednosti</NuxtLink>
    </p>
  </UiAlert>
  <UiAlert
    v-else-if="status === 'UNSURE'"
    tone="warning"
    title="Nije poznato da li je objekat bezbedan"
  >
    <p>
      Porodica ne zna da li je potrebna stručna procena. Dok se to ne utvrdi, ne ulazite u objekat i
      ne počinjite radove na konstrukciji.
      <NuxtLink to="/bezbednost" class="link">Pravila bezbednosti</NuxtLink>
    </p>
  </UiAlert>
  <p v-else class="text-small text-ink-soft">
    {{
      status === 'REPORTED_DONE'
        ? 'Porodica navodi da je stručna procena bezbednosti obavljena.'
        : 'Porodica navodi da šteta nije na konstrukciji kuće.'
    }}
    Platforma to nije proverila.
    <NuxtLink to="/bezbednost" class="link">Pravila bezbednosti</NuxtLink>
  </p>
</template>
