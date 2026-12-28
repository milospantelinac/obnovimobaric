<script setup lang="ts">
import { HandHelping, PhoneCall } from '@lucide/vue';

const { initiative } = useAppConfig();
const api = useApi();

/** One part that fails must not take the whole page with it. */
const { data } = await useAsyncData('home', async () => {
  const optional = <T,>(request: Promise<T>): Promise<T | null> => request.catch(() => null);
  const active = 'published,in_progress';
  const [statistics, urgent, newest, completed] = await Promise.all([
    optional(api.statistics()),
    optional(
      api.projects.list({ status: active, priority: 'urgent', sort: 'urgent', pageSize: 4 }),
    ),
    optional(api.projects.list({ status: active, sort: 'newest', pageSize: 12 })),
    optional(api.projects.list({ status: 'completed', sort: 'updated', pageSize: 4 })),
  ]);
  return { statistics, urgent, newest, completed };
});

const urgent = computed(() => data.value?.urgent?.items ?? []);
const active = computed(() => {
  const shown = new Set(urgent.value.map((project) => project.id));
  return (data.value?.newest?.items ?? []).filter((project) => !shown.has(project.id)).slice(0, 8);
});
const completed = computed(() => data.value?.completed?.items ?? []);

/**
 * Every row of cards is full: two on a tablet, three or four on a computer. A phone shows one card
 * below the other, so it gets fewer of them. The rest is one link away.
 */
const FEWER_URGENT = ['', '', '', 'max-sm:hidden lg:hidden xl:flex'];
const FEWER_FAMILIES = [
  '',
  '',
  '',
  'max-sm:hidden',
  'max-lg:hidden',
  'max-lg:hidden',
  'max-xl:hidden',
  'max-xl:hidden',
];
const FEWER_COMPLETED = ['', '', 'max-lg:hidden', 'max-xl:hidden'];

const isUnavailable = computed(() => data.value !== undefined && data.value?.newest === null);

const { siteUrl } = useRuntimeConfig().public;
usePageSeo({
  title: `${initiative.name} | Zajedno vraćamo ljudima njihov dom`,
  description: `Građevinski materijal, majstorske usluge i volonterska pomoć za obnovu domova u ${initiative.place.locative}. Direktan kontakt sa porodicama, bez novčanih donacija.`,
});
useStructuredData({
  '@type': 'WebSite',
  name: initiative.name,
  url: `${siteUrl}/`,
  inLanguage: 'sr-Latn-RS',
});
</script>

<template>
  <div>
    <HomeHero />
    <div class="shell pb-8 lg:pb-12"><SiteOfficialReport /></div>
    <!-- "Želim da pomognem" leads here. -->
    <SiteSection
      id="pomoc"
      title="Kako želite da pomognete?"
      :more="{ label: 'Korak po korak', to: '/kako-pomoci' }"
      class="lg:pt-0"
    >
      <HomeWaysToHelp
        :families="data?.newest?.total"
        :materials="data?.statistics?.activeMaterialRequirements"
        :services="data?.statistics?.activeServiceRequirements"
      />
    </SiteSection>
    <HomeStatistics v-if="data?.statistics" :statistics="data.statistics" />

    <div v-if="isUnavailable" class="shell pt-12">
      <UiAlert tone="warning" title="Projekti trenutno ne mogu da se prikažu.">
        Pokušajte ponovo za nekoliko minuta.
      </UiAlert>
    </div>

    <SiteSection
      v-if="urgent.length > 0"
      title="Gde je pomoć najhitnija"
      :more="{ label: 'Svi hitni projekti', to: '/projekti?priority=urgent' }"
    >
      <template #intro>
        Oznaku „hitno” potvrđuje administrator, prema unapred određenim razlozima. Ona nije procena
        bezbednosti objekta.
      </template>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <ProjectCard
          v-for="(project, index) in urgent"
          :key="project.id"
          :project="project"
          :class="FEWER_URGENT[index]"
        />
      </div>
    </SiteSection>

    <SiteSection
      v-if="active.length > 0"
      title="Porodice kojima je potrebna pomoć"
      :more="{ label: 'Svi projekti obnove', to: '/projekti' }"
    >
      <template #intro>
        Svaka porodica ima svoj projekat obnove. Pomozite u celini ili obezbedite samo jednu stavku.
      </template>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <ProjectCard
          v-for="(project, index) in active"
          :key="project.id"
          :project="project"
          :class="FEWER_FAMILIES[index]"
        />
      </div>
    </SiteSection>

    <SiteSection
      v-if="completed.length > 0"
      title="Završene obnove"
      :more="{ label: 'Svi završeni projekti', to: '/projekti?status=completed' }"
    >
      <template #intro>Prikazane uz saglasnost porodica.</template>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <ProjectCard
          v-for="(project, index) in completed"
          :key="project.id"
          :project="project"
          :class="FEWER_COMPLETED[index]"
        />
      </div>
    </SiteSection>

    <section aria-labelledby="family-title" class="shell py-12 lg:py-16">
      <div
        class="border-ink grid gap-6 border-2 bg-white p-6 sm:p-10 lg:grid-cols-[2fr_1fr] lg:items-center lg:gap-12"
      >
        <div>
          <h2 id="family-title" class="text-h2">Oštećen je Vaš dom?</h2>
          <p class="text-ink-soft mt-3 max-w-(--container-text)">
            Napravite projekat obnove: opišite štetu, dodajte fotografije i navedite šta Vam je
            potrebno. Sami odlučujete šta će biti javno. Prijava je besplatna i možete da je
            prekinete i nastavite kasnije.
          </p>
        </div>
        <div class="flex flex-col gap-3">
          <UiButton to="/prijavi-stetu" size="lg">Prijavi štetu</UiButton>
          <UiButton to="/bezbednost" variant="quiet">Pre ulaska u oštećen objekat</UiButton>
        </div>
      </div>

      <div class="mt-6 grid gap-6 md:grid-cols-2">
        <div class="border-rule rounded-surface flex flex-col border bg-white p-6 sm:p-8">
          <PhoneCall :size="28" class="text-forest" aria-hidden="true" />
          <h2 class="text-h3 mt-3">Treba Vam pomoć, a ne biste da se prijavljujete?</h2>
          <p class="text-ink-soft mt-2 mb-5 flex-1">
            Pogledajte firme i ljude koji besplatno nude materijal, majstorske radove, savet ili
            prevoz, pa ih pozovite. Nalog nije potreban.
          </p>
          <UiButton to="/ko-nudi-pomoc" variant="secondary">Ko nudi pomoć</UiButton>
        </div>
        <div class="border-rule rounded-surface flex flex-col border bg-white p-6 sm:p-8">
          <HandHelping :size="28" class="text-forest" aria-hidden="true" />
          <h2 class="text-h3 mt-3">Imate materijal, zanat ili vozilo?</h2>
          <p class="text-ink-soft mt-2 mb-5 flex-1">
            Upišite se na spisak kao firma ili privatno lice. Napišite šta možete da ponudite, a
            porodice će Vas zvati.
          </p>
          <UiButton to="/registracija?vrsta=ponuda" variant="secondary">Ponudite pomoć</UiButton>
        </div>
      </div>
    </section>
  </div>
</template>
