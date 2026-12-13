<script setup lang="ts">
import { formatDate } from '@obnovimo/shared';

/** Says openly that a legal text is a draft, until somebody enters the date of the legal review. */
const { legalTexts } = useAppConfig();
</script>

<template>
  <div class="max-w-(--container-text)">
    <UiAlert v-if="!legalTexts.reviewedAt" tone="warning" title="Ovo je nacrt">
      <p>
        Tekst još nije pregledao pravnik. Pre nego što platforma počne da se koristi sa pravim
        podacima, mora da prođe stručnu proveru.
      </p>
    </UiAlert>
    <p class="text-small text-ink-soft mt-4">
      Poslednja izmena teksta: {{ formatDate(legalTexts.updatedAt) }}
    </p>
  </div>
</template>
