<script setup lang="ts">
const api = useApi();
const route = useRoute();

usePageSeo(() => ({
  title: 'Pomoć koju nudim',
  description: 'Ponude koje ste poslali porodicama.',
  noindex: true,
}));

const page = computed(() => Number(firstQueryValue(route.query.page)) || 1);
const { data, error, status, refresh } = await useAsyncData(
  'my-offers-page',
  () => api.offers.mine(page.value),
  { watch: [page] },
);
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Pomoć koju nudim</h1>
    <p class="text-lead text-ink-soft mt-3 max-w-(--container-text)">
      Ponuda je poruka porodici. Kao stigla pomoć računa se tek kada je porodica potvrdi.
    </p>
    <UiRequest :pending="status === 'pending' && !data" :error="error" @retry="refresh()">
      <UiEmpty v-if="!data?.items.length" title="Još niste nikome ponudili pomoć" class="mt-8">
        <p>Pogledajte šta je porodicama potrebno i javite se onoj kojoj možete da pomognete.</p>
        <UiButton to="/projekti">Projekti obnove</UiButton>
      </UiEmpty>
      <template v-else>
        <h2 class="sr-only">Poslate ponude</h2>
        <ul class="border-ink mt-8 border-t-2">
          <DonorOfferItem
            v-for="offer in data.items"
            :key="offer.id"
            :offer="offer"
            @changed="refresh()"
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
