<script setup lang="ts">
import { formatNumber, type PublicStatistics } from '@obnovimo/shared';

/** What has already been done. What is still missing stands in the cards of HomeWaysToHelp. */
const props = defineProps<{ statistics: PublicStatistics }>();

const FIGURES: { key: keyof PublicStatistics; label: string }[] = [
  { key: 'confirmedMaterialDonations', label: 'Potvrđene donacije materijala' },
  { key: 'completedProjects', label: 'Završeni projekti obnove' },
];
const isEmpty = computed(() => props.statistics.publishedProjects === 0);
const hasResults = computed(() => FIGURES.some(({ key }) => props.statistics[key] > 0));
</script>

<template>
  <section
    v-if="isEmpty || hasResults"
    aria-labelledby="statistics-title"
    class="border-ink border-y-2 bg-white"
  >
    <div class="shell py-8 lg:py-10">
      <h2 id="statistics-title" class="sr-only">
        {{ hasResults ? 'Šta je već urađeno' : 'Trenutno stanje' }}
      </h2>
      <p v-if="!hasResults" class="max-w-(--container-text)">
        Još nema objavljenih projekata. Pojaviće se ovde čim prve porodice prijave štetu i potrebnu
        pomoć.
      </p>
      <template v-else>
        <dl class="sm:grid sm:grid-cols-2">
          <div
            v-for="figure in FIGURES"
            :key="figure.key"
            class="border-rule flex items-baseline gap-3 py-3 not-first:border-t sm:flex-row-reverse sm:justify-end sm:gap-4 sm:px-6 sm:py-0 sm:not-first:border-t-0 sm:not-first:border-l sm:first:pl-0"
          >
            <dt class="flex flex-1 items-baseline gap-3 sm:flex-none">
              {{ figure.label }}<span class="leader sm:hidden" aria-hidden="true" />
            </dt>
            <dd class="font-display figures text-h2 leading-none font-extrabold lg:text-h1">
              {{ formatNumber(statistics[figure.key]) }}
            </dd>
          </div>
        </dl>
        <p class="text-small text-ink-soft mt-4 lg:mt-6">
          Donacija se računa tek kada porodica potvrdi da je stigla.
          <NuxtLink to="/transparentnost" class="link">Kako brojimo</NuxtLink>
        </p>
      </template>
    </div>
  </section>
</template>
