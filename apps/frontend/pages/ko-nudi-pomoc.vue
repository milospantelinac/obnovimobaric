<script setup lang="ts">
import { HandHelping } from '@lucide/vue';
import { HELP_GROUP_LABELS, HELP_GROUPS, pluralize, PLURALS } from '@obnovimo/shared';

/** For families without a project on the site: who offers help, so that they can call by themselves. */
const FILTERS = ['q', 'type'] as const;

const { initiative } = useAppConfig();
const api = useApi();
const route = useRoute();
const session = useSessionStore();
const { applied, draft, activeCount, apply } = useFilterForm(FILTERS);

const { data: providers, error } = await useAsyncData(
  'providers',
  () => api.providers.list(apiQuery(applied.value, route.query)),
  { watch: [() => route.query] },
);

const types = computed({
  get: () => splitFilter(draft.type),
  set: (next) => {
    draft.type = next.join(',');
  },
});
const options = HELP_GROUPS.map((group) => ({
  value: group.toLowerCase(),
  label: HELP_GROUP_LABELS[group],
}));
/** Somebody who is signed in goes straight to the form. */
const offerLink = computed(() =>
  session.user ? '/nalog/nudim-pomoc' : '/registracija?vrsta=ponuda',
);

usePageSeo(() => ({
  title: 'Ko nudi pomoć',
  description: `Firme i pojedinci koji besplatno nude građevinski materijal, majstorske radove, stručnu pomoć i prevoz porodicama u ${initiative.place.locative}. Pozovite ih direktno, bez naloga.`,
  noindex: activeCount.value > 0,
  canonicalQuery: {
    page: providers.value && providers.value.page > 1 ? String(providers.value.page) : undefined,
  },
}));
</script>

<template>
  <div>
    <SitePageHeader title="Ko nudi pomoć" :crumbs="[{ label: 'Ko nudi pomoć' }]">
      Firme i ljudi koji besplatno nude materijal, rad, znanje ili prevoz. Izaberite šta Vam treba i
      pozovite. Ne treba Vam nalog.
    </SitePageHeader>

    <div
      class="shell grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[19rem_1fr] lg:gap-12"
    >
      <UiFilterPanel :active-count="activeCount" @apply="apply">
        <template #search>
          <UiInput
            v-model="draft.q"
            name="q"
            type="search"
            label="Pretraga"
            hint="Na primer: crep, krov, kamion"
            optional
            :maxlength="100"
          />
        </template>
        <UiChoices v-model="types" name="type" legend="Šta Vam treba?" :options="options" />
      </UiFilterPanel>

      <section aria-labelledby="results-title" class="min-w-0">
        <UiAlert v-if="error" tone="error" title="Spisak trenutno ne može da se prikaže.">
          {{ error.message }}
        </UiAlert>
        <template v-else-if="providers">
          <div role="status">
            <h2 id="results-title" class="text-h3">
              {{
                providers.total === 0
                  ? 'Nema takvih ponuda'
                  : pluralize(providers.total, PLURALS.provider)
              }}
            </h2>
          </div>
          <p v-if="providers.total > 0" class="text-ink-soft mt-1">
            Poređane po abecedi. Pomoć je besplatna: ako neko traži novac,
            <NuxtLink to="/prijava-zloupotrebe" class="link">javite nam</NuxtLink>.
          </p>
          <ul v-if="providers.items.length > 0" class="mt-5 grid gap-5 md:grid-cols-2">
            <ProviderItem
              v-for="provider in providers.items"
              :key="provider.id"
              :provider="provider"
            />
          </ul>
          <UiEmpty
            v-else
            :title="
              activeCount > 0 ? 'Ništa ne odgovara ovim filterima.' : 'Još niko nije na spisku.'
            "
            class="mt-5"
          >
            <p v-if="activeCount > 0">
              Pokušajte sa manje uslova ili pogledajte
              <NuxtLink to="/ko-nudi-pomoc" class="link">sve ponude</NuxtLink>.
            </p>
            <p v-else>
              Za to vreme možete da
              <NuxtLink to="/prijavi-stetu" class="link">prijavite štetu</NuxtLink>, pa će se ljudi
              koji mogu da pomognu javljati Vama.
            </p>
          </UiEmpty>
          <UiPagination
            :page="providers.page"
            :total-pages="providers.totalPages"
            label="Strane sa ponudama pomoći"
            class="mt-8"
          />
        </template>
      </section>
    </div>

    <div class="shell mt-14">
      <section
        aria-labelledby="join-title"
        class="border-ink grid gap-5 border-2 bg-white p-6 sm:p-9 lg:grid-cols-[2fr_1fr] lg:items-center"
      >
        <div class="min-w-0">
          <h2 id="join-title" class="text-h2 flex flex-wrap items-center gap-x-3">
            <HandHelping :size="28" class="text-forest shrink-0" aria-hidden="true" />
            <span class="min-w-0 flex-[1_1_9rem]">I Vi možete da pomognete?</span>
          </h2>
          <p class="text-ink-soft mt-3 max-w-(--container-text)">
            Upišite se kao firma ili privatno lice: materijal, majstorski radovi, stručno znanje,
            mašina ili prevoz. Ponudu pregledamo pre objavljivanja, a možete da je pauzirate ili
            obrišete kad god želite.
          </p>
        </div>
        <UiButton :to="offerLink">Ponudite pomoć</UiButton>
      </section>
    </div>
  </div>
</template>
