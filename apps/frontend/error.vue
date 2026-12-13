<script setup lang="ts">
import type { NuxtError } from '#app';

const props = defineProps<{ error: NuxtError<{ code?: string; requestId?: string }> }>();

const TEXTS: Record<number, { title: string; text: string }> = {
  403: { title: 'Nemate pristup ovoj stranici', text: 'Prijavite se nalogom koji ima pristup.' },
  404: {
    title: 'Ova stranica ne postoji',
    text: 'Moguće je da je adresa pogrešno prepisana ili da je projekat dobio novu adresu.',
  },
  410: {
    title: 'Ovaj projekat više nije javan',
    text: 'Moguće je da ga je porodica sakrila ili arhivirala. Pogledajte druge domove kojima je pomoć potrebna.',
  },
  429: {
    title: 'Previše zahteva',
    text: 'Za kratko vreme je otvoreno mnogo stranica. Sačekajte minut i pokušajte ponovo.',
  },
  503: {
    title: 'Sajt je privremeno nedostupan',
    text: 'Pokušajte ponovo za nekoliko minuta. Podaci porodica su sačuvani.',
  },
};
const status = computed(() => props.error.statusCode ?? 500);
const content = computed(
  () =>
    TEXTS[status.value] ?? {
      title: 'Došlo je do greške',
      text: 'Nije do Vas. Pokušajte ponovo za nekoliko minuta.',
    },
);
const isOurs = computed(() => status.value >= 500);

usePageSeo(() => ({
  title: content.value.title,
  description: content.value.text,
  noindex: true,
}));
</script>

<template>
  <NuxtLayout name="default">
    <div class="shell grid items-center gap-10 py-14 lg:grid-cols-[3fr_2fr] lg:py-24">
      <div>
        <p class="font-display figures text-ink-soft text-h3 font-extrabold">{{ status }}</p>
        <h1 class="text-h1 mt-2 max-w-[18ch] font-extrabold" tabindex="-1">{{ content.title }}</h1>
        <p class="text-lead text-ink-soft mt-4 max-w-(--container-form)">{{ content.text }}</p>
        <p v-if="isOurs && error.data?.requestId" class="text-small text-ink-soft mt-4">
          Ako se greška ponavlja, pošaljite nam ovu oznaku:
          <code class="select-all">{{ error.data.requestId }}</code>
        </p>
        <div class="mt-8 flex flex-col gap-3 sm:flex-row">
          <!-- Links work even if the scripts didn't load. Nuxt clears the error after navigating. -->
          <UiButton to="/projekti">Projekti obnove</UiButton>
          <UiButton to="/" variant="secondary">Početna strana</UiButton>
        </div>
      </div>
      <SiteMark class="text-forest hidden h-64 w-64 justify-self-center lg:block" />
    </div>
  </NuxtLayout>
</template>
