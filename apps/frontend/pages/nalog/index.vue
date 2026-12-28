<script setup lang="ts">
const api = useApi();
const session = useSessionStore();

usePageSeo(() => ({ title: 'Moj nalog', description: 'Projekti i ponude pomoći.', noindex: true }));

const isFamily = computed(() => session.hasRole('FAMILY'));
const {
  data: projects,
  error: projectsError,
  status: projectsStatus,
  refresh: reloadProjects,
} = await useAsyncData('my-projects', () => api.projects.mine(), { default: () => [] });

const {
  data: offers,
  error: offersError,
  status: offersStatus,
  refresh: reloadOffers,
} = await useMyOffers();

const active = computed(() => projects.value.filter(({ status }) => status !== 'ARCHIVED'));
const archived = computed(() => projects.value.filter(({ status }) => status === 'ARCHIVED'));
const showsProjects = computed(() => isFamily.value || projects.value.length > 0);
const showsOffers = computed(() => (offers.value?.total ?? 0) > 0 || !showsProjects.value);
</script>

<template>
  <div class="space-y-14">
    <!-- The card with the tabs says where we are; the heading is kept for screen readers. -->
    <h1 class="sr-only" tabindex="-1">Moj nalog</h1>

    <SiteOfficialReport v-if="showsProjects" />

    <section v-if="showsProjects" aria-labelledby="projects-title">
      <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 id="projects-title" class="text-h2">Moji projekti</h2>
        <NuxtLink
          v-if="active.length > 0"
          to="/prijavi-stetu"
          class="link flex min-h-11 items-center"
          >Prijavi štetu na još jednom domu</NuxtLink
        >
      </div>
      <UiRequest
        :pending="projectsStatus === 'pending'"
        :error="projectsError"
        class="mt-5"
        @retry="reloadProjects()"
      >
        <UiEmpty v-if="projects.length === 0" title="Još niste prijavili štetu" class="mt-5">
          <p>
            Opišite šta se dogodilo i napišite šta Vam je potrebno. Ljudi koji mogu da pomognu
            javiće se direktno Vama.
          </p>
          <UiButton to="/prijavi-stetu">Prijavi štetu</UiButton>
        </UiEmpty>
        <ul v-else class="border-ink mt-5 border-t-2">
          <OwnProjectRow v-for="project in active" :key="project.id" :project="project" />
        </ul>
        <details v-if="archived.length > 0" class="mt-4">
          <summary class="link flex min-h-12 items-center">
            Arhivirani projekti ({{ archived.length }})
          </summary>
          <ul>
            <OwnProjectRow v-for="project in archived" :key="project.id" :project="project" />
          </ul>
        </details>
      </UiRequest>
    </section>

    <section v-if="showsOffers" aria-labelledby="offers-title">
      <h2 id="offers-title" class="text-h2">Pomoć koju nudim</h2>
      <UiRequest :pending="offersStatus === 'pending'" :error="offersError" @retry="reloadOffers()">
        <UiEmpty v-if="!offers?.items.length" title="Još niste nikome ponudili pomoć" class="mt-5">
          <p>
            Pogledajte šta je porodicama potrebno. Možete odmah da pozovete ili da ostavite ponudu.
          </p>
          <div class="flex flex-col gap-3 sm:flex-row">
            <UiButton to="/materijal">Potreban materijal</UiButton>
            <UiButton to="/usluge" variant="secondary">Potrebne usluge</UiButton>
          </div>
        </UiEmpty>
        <template v-else>
          <ul class="border-ink mt-5 border-t-2">
            <DonorOfferItem
              v-for="offer in offers.items.slice(0, 5)"
              :key="offer.id"
              :offer="offer"
              @changed="reloadOffers()"
            />
          </ul>
          <NuxtLink
            v-if="offers.total > 5"
            to="/nalog/ponude"
            class="link mt-2 flex min-h-11 items-center font-semibold"
            >Sve ponude ({{ offers.total }})</NuxtLink
          >
        </template>
      </UiRequest>
    </section>

    <section v-if="!showsProjects" aria-labelledby="damage-title">
      <h2 id="damage-title" class="text-h3">Oštećen je i Vaš dom?</h2>
      <p class="mt-1">
        Istim nalogom možete i da
        <NuxtLink to="/prijavi-stetu" class="link">prijavite štetu</NuxtLink>.
      </p>
    </section>
  </div>
</template>
