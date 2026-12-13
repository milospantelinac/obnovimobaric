<script setup lang="ts">
import { Check } from '@lucide/vue';

const { initiative } = useAppConfig();

const PROMISES = [
  'Bez novčanih donacija.',
  'Direktan kontakt sa porodicama.',
  'Transparentan pregled potrebne pomoći.',
];

const SCHEDULE = [
  { number: 1, name: 'Crep', done: 450, total: 850, text: 'još 400 komada' },
  { number: 2, name: 'Prozori', done: 1, total: 2, text: 'još 1 komad' },
  { number: 3, name: 'Ulazna vrata', done: 1, total: 1, text: 'stigla' },
  { number: 4, name: 'Fasada', done: 0, total: 96, text: 'još 96 m²' },
];
</script>

<template>
  <section
    class="shell grid gap-12 pt-10 pb-16 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pt-16 lg:pb-24"
  >
    <div class="lg:pt-4">
      <p class="tracking-label text-small text-forest font-semibold uppercase">
        {{ initiative.eyebrow }}
      </p>
      <h1 class="text-hero mt-4 max-w-[13ch] font-extrabold">{{ initiative.headline }}</h1>
      <p class="text-lead text-ink-soft mt-6 max-w-(--container-form)">
        Pomozimo porodicama da obnove svoje domove. Donirajte građevinski materijal, ponudite svoje
        znanje, vreme ili profesionalne usluge i pomozite tamo gde je pomoć zaista potrebna.
      </p>
      <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-4">
        <UiButton to="/projekti" size="lg" class="sm:whitespace-nowrap">Želim da pomognem</UiButton>
        <UiButton to="/prijavi-stetu" size="lg" variant="secondary" class="sm:whitespace-nowrap">
          Potrebna mi je pomoć
        </UiButton>
      </div>
      <ul class="mt-9 space-y-2">
        <li v-for="promise in PROMISES" :key="promise" class="flex items-start gap-3 font-medium">
          <Check :size="20" class="text-forest mt-1 shrink-0" aria-hidden="true" />
          {{ promise }}
        </li>
      </ul>
    </div>

    <figure class="border-ink bg-paper self-start border-2">
      <HomeHouse class="px-2 pt-2" />
      <dl class="border-ink grid border-t-2 sm:grid-cols-2">
        <div
          v-for="item in SCHEDULE"
          :key="item.number"
          class="border-rule px-4 py-3 not-first:border-t sm:px-5 sm:odd:border-r sm:nth-2:border-t-0"
        >
          <dt class="flex items-baseline gap-2.5 font-semibold">
            <span class="font-display text-ink-soft font-extrabold">{{ item.number }}</span>
            {{ item.name }}
          </dt>
          <dd class="mt-1.5">
            <UiMeasure :done="item.done" :total="item.total" />
            <span class="figures text-small mt-1 block">{{ item.text }}</span>
          </dd>
        </div>
      </dl>
      <figcaption class="border-ink text-small text-ink-soft border-t-2 px-4 py-3 sm:px-5">
        Primer na zamišljenoj kući: puno polje je ono što je stiglo, šrafirano ono što još
        nedostaje.
      </figcaption>
    </figure>
  </section>
</template>
