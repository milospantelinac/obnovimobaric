<script setup lang="ts">
import {
  formatNumber,
  type PublicStatistics,
  URGENCY_CRITERIA,
  URGENCY_CRITERION_LABELS,
} from '@obnovimo/shared';

const api = useApi();
const { data: statistics } = await useAsyncData('statistics', () =>
  api.statistics().catch(() => null),
);

const REVIEW = [
  {
    title: 'Porodica popunjava projekat',
    text: 'Opis štete, fotografije, potrebne količine i poslove unosi vlasnik naloga. Pre slanja na jednom mestu vidi šta će biti javno, a šta ne.',
  },
  {
    title: 'Administrator čita i gleda fotografije',
    text: 'Proverava da li je jasno šta je potrebno, da li se negde traži novac i da li su slučajno objavljeni lični podaci, tačna adresa ili lica dece.',
  },
  {
    title: 'Projekat postaje javan ili se vraća na ispravku',
    text: 'Ako nešto treba promeniti, porodica dobija obrazloženje i može ponovo da pošalje projekat.',
  },
  {
    title: 'Izmene se vide odmah, a pregledaju naknadno',
    text: 'Porodica ne čeka da bi ispravila količinu. Svaka izmena opisa ili potrebe ide na listu za ponovni pregled.',
  },
] as const;

const LEVELS = [
  {
    title: 'Navela je porodica',
    text: 'Opis, količine, fotografije i podatak o tome da li je stručna procena već obavljena. Mi to prenosimo, ali ne potvrđujemo.',
  },
  {
    title: 'Pregledao je administrator',
    text: 'Pročitan je tekst i pregledane su fotografije. Administrator nije bio na licu mesta i ne potvrđuje ni štetu ni vlasništvo.',
  },
  {
    title: 'Nezavisno je provereno',
    text: 'Štetu je utvrdio neko treći, na primer komisija ili inženjer. Tada uz projekat piše ko je proverio i kada. Bez takvog izvora ova oznaka ne postoji.',
  },
] as const;

const FIGURES: { key: keyof PublicStatistics; label: string; text: string }[] = [
  {
    key: 'publishedProjects',
    label: 'Objavljeni projekti obnove',
    text: 'Projekti koji su sada otvoreni za pomoć, zajedno sa obnovama koje su završene.',
  },
  {
    key: 'activeMaterialRequirements',
    label: 'Aktivni zahtevi za materijal',
    text: 'Stavke materijala koje još nisu u potpunosti stigle, u projektima koji su u toku.',
  },
  {
    key: 'activeServiceRequirements',
    label: 'Aktivni zahtevi za usluge',
    text: 'Poslovi koji još nisu završeni, u projektima koji su u toku.',
  },
  {
    key: 'confirmedMaterialDonations',
    label: 'Potvrđene donacije materijala',
    text: 'Isporuke za koje je porodica potvrdila da su stigle. Ponude i obećanja se ne broje.',
  },
  {
    key: 'completedProjects',
    label: 'Završeni projekti obnove',
    text: 'Obnove koje je porodica označila kao završene. Broje se i one čiju stranicu porodica nije želela da ostavi javnom.',
  },
];

usePageSeo({
  title: 'Transparentnost',
  description:
    'Kako projekat postaje javan, šta administrator proverava, a šta ne, kada se koristi oznaka „hitno” i kako se računa svaka brojka na sajtu.',
});
</script>

<template>
  <div>
    <SitePageHeader title="Transparentnost" :crumbs="[{ label: 'Transparentnost' }]">
      Šta znamo, šta ne znamo i kako dolazimo do svake brojke na ovom sajtu.
    </SitePageHeader>

    <section aria-labelledby="review-title" class="shell">
      <h2 id="review-title" class="text-h2 mb-6">Kako projekat postaje javan</h2>
      <SiteSteps :steps="REVIEW" />
    </section>

    <section aria-labelledby="levels-title" class="shell py-14 lg:py-20">
      <h2 id="levels-title" class="text-h2">Tri stvari koje ne mešamo</h2>
      <p class="text-ink-soft mt-3 max-w-(--container-text)">
        Na stranici svakog projekta, u delu „Šta je provereno”, piše šta od ovoga važi za njega.
      </p>
      <dl class="border-ink mt-7 grid border-t-2 md:grid-cols-3">
        <div
          v-for="level in LEVELS"
          :key="level.title"
          class="border-rule border-b py-6 md:border-b-0 md:px-7 md:first:pl-0 md:not-first:border-l"
        >
          <dt class="font-display text-h3 font-bold">{{ level.title }}</dt>
          <dd class="text-ink-soft mt-2">{{ level.text }}</dd>
        </div>
      </dl>
    </section>

    <section aria-labelledby="figures-title" class="border-ink border-y-2 bg-white">
      <div class="shell py-12 lg:py-16">
        <h2 id="figures-title" class="text-h2">Kako brojimo</h2>
        <p class="text-ink-soft mt-3 max-w-(--container-text)">
          Brojke se računaju direktno iz baze podataka i osvežavaju se svakog minuta. Ništa se ne
          zaokružuje i ne procenjuje.
        </p>
        <dl class="mt-7">
          <div
            v-for="figure in FIGURES"
            :key="figure.key"
            class="border-rule grid gap-x-8 gap-y-1 border-t py-4 sm:grid-cols-[7rem_minmax(0,1fr)]"
          >
            <dt class="font-semibold sm:col-start-2">{{ figure.label }}</dt>
            <dd
              class="font-display figures text-h1 leading-none font-extrabold sm:col-start-1 sm:row-span-2 sm:row-start-1"
            >
              {{ statistics ? formatNumber(statistics[figure.key]) : '–' }}
            </dd>
            <dd class="text-ink-soft max-w-(--container-text) sm:col-start-2">{{ figure.text }}</dd>
          </div>
        </dl>
        <p v-if="!statistics" class="mt-4">Brojke trenutno ne mogu da se učitaju.</p>
      </div>
    </section>

    <div class="shell grid gap-x-16 gap-y-12 pt-14 lg:grid-cols-2 lg:pt-20">
      <section aria-labelledby="urgent-title" class="prose">
        <h2 id="urgent-title" class="text-h2">Kada piše „Hitno”</h2>
        <p>
          Porodica može da zatraži ovu oznaku za jednu potrebu ako važi bar jedno od sledećeg, a
          administrator je potvrđuje ili odbija uz obrazloženje:
        </p>
        <ul>
          <li v-for="criterion in URGENCY_CRITERIA" :key="criterion">
            {{ URGENCY_CRITERION_LABELS[criterion] }}
          </li>
        </ul>
        <p>Oznaka govori o potrebi porodice. Ona nije procena bezbednosti objekta.</p>
      </section>

      <section aria-labelledby="admin-title" class="prose">
        <h2 id="admin-title" class="text-h2">Šta rade administratori</h2>
        <p>
          Mogu da sakriju projekat, fotografiju ili objavu, uklone osetljiv podatak i obustave
          nalog. Za svaku takvu odluku postoji zapis o tome ko ju je doneo i kada. Ako odluka menja
          projekat, porodica vidi i razlog.
        </p>
        <p>
          Administratori ne biraju kome će ko pomoći, ne vide ponude koje porodice dobijaju i ne
          mogu da potvrde isporuku umesto porodice.
        </p>
        <p>
          Nešto ne deluje u redu?
          <NuxtLink to="/prijava-zloupotrebe">Prijavite nam</NuxtLink>.
        </p>
      </section>
    </div>
  </div>
</template>
