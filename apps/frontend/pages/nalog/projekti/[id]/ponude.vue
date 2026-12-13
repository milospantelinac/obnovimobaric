<script setup lang="ts">
import type { OwnerOffer } from '@obnovimo/shared';

const api = useApi();
const route = useRoute();
const { project, reload } = useManagedProject();

usePageSeo(() => ({ title: 'Ponude pomoći', description: 'Ponude pomoći.', noindex: true }));

const page = computed(() => Number(firstQueryValue(route.query.page)) || 1);
const { data, error, status, refresh } = await useAsyncData(
  `offers:${project.value.id}`,
  () => api.projects.offers(project.value.id, page.value),
  { watch: [page] },
);

/** The answered offer changes in place. Sorting the list again would move it from under the finger. */
function replace(offer: OwnerOffer): void {
  if (!data.value) return;
  data.value = {
    ...data.value,
    items: data.value.items.map((item) => (item.id === offer.id ? offer : item)),
  };
  void reload().catch(() => undefined);
}
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Ponude pomoći</h1>
    <p class="text-lead text-ink-soft mt-3 max-w-(--container-text)">
      Pozovite ljude koji su se javili i dogovorite se direktno. Pomoć se računa tek kada je
      potvrdite.
    </p>
    <UiAlert tone="info" class="mt-5">
      Nikome ne šaljite novac i ne dajte podatke sa platne kartice. Ako neko traži uplatu ili lične
      dokumente,
      <NuxtLink :to="`/prijava-zloupotrebe?projekat=${project.slug}`" class="link"
        >prijavite to</NuxtLink
      >.
    </UiAlert>

    <UiRequest :pending="status === 'pending' && !data" :error="error" @retry="refresh()">
      <UiEmpty v-if="!data?.items.length" title="Još nema ponuda" class="mt-8">
        <p>
          Kada se neko javi preko sajta, ponuda će se pojaviti ovde, a Vi ćete dobiti i poruku
          e-poštom. Podelite link projekta sa ljudima koje poznajete, to najviše pomaže.
        </p>
      </UiEmpty>
      <template v-else>
        <ul class="border-ink mt-8 border-t-2">
          <OfferItem
            v-for="offer in data.items"
            :key="offer.id"
            :offer="offer"
            @changed="replace"
            @confirmed="refresh()"
          />
        </ul>
        <UiPagination
          :page="data.page"
          :total-pages="data.totalPages"
          label="Strane sa ponudama"
          class="mt-8"
        />
      </template>
    </UiRequest>
  </div>
</template>
