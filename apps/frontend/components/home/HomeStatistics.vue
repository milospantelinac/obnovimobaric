<script setup lang="ts">
import { formatNumber, type PublicStatistics } from '@obnovimo/shared';

const props = defineProps<{ statistics: PublicStatistics }>();

const FIGURES: { key: keyof PublicStatistics; label: string }[] = [
  { key: 'publishedProjects', label: 'Objavljeni projekti obnove' },
  { key: 'activeMaterialRequirements', label: 'Aktivni zahtevi za materijal' },
  { key: 'activeServiceRequirements', label: 'Aktivni zahtevi za usluge' },
  { key: 'confirmedMaterialDonations', label: 'Potvrđene donacije materijala' },
  { key: 'completedProjects', label: 'Završeni projekti obnove' },
];
const hasData = computed(() => props.statistics.publishedProjects > 0);
</script>

<template>
  <section aria-labelledby="statistics-title" class="border-ink border-y-2 bg-white">
    <div class="shell py-8 lg:py-10">
      <h2 id="statistics-title" class="sr-only">Trenutno stanje</h2>
      <p v-if="!hasData" class="max-w-(--container-text)">
        Još nema objavljenih projekata. Pojaviće se ovde čim prve porodice prijave štetu i potrebnu
        pomoć.
      </p>
      <dl v-else class="lg:grid lg:grid-cols-5">
        <div
          v-for="figure in FIGURES"
          :key="figure.key"
          class="border-rule flex items-baseline gap-3 py-3 not-first:border-t lg:flex-col-reverse lg:items-start lg:justify-end lg:gap-2 lg:px-6 lg:py-0 lg:not-first:border-t-0 lg:not-first:border-l lg:first:pl-0"
        >
          <dt class="lg:text-small lg:text-ink-soft flex flex-1 items-baseline gap-3 lg:flex-none">
            {{ figure.label }}<span class="leader lg:hidden" aria-hidden="true" />
          </dt>
          <dd class="font-display figures text-h2 leading-none font-extrabold lg:text-h1">
            {{ formatNumber(statistics[figure.key]) }}
          </dd>
        </div>
      </dl>
      <p v-if="hasData" class="text-small text-ink-soft mt-4 lg:mt-6">
        Donacija se računa tek kada porodica potvrdi da je stigla.
        <NuxtLink to="/transparentnost" class="link">Kako brojimo</NuxtLink>
      </p>
    </div>
  </section>
</template>
