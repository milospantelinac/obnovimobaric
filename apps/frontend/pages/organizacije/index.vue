<script setup lang="ts">
import { Building2, ChevronRight } from '@lucide/vue';
import { HELP_GROUP_LABELS } from '@obnovimo/shared';

const api = useApi();
const route = useRoute();
const { data: organizations, error } = await useAsyncData(
  'organizations',
  () => api.organizations.list(Math.max(1, Number(firstQueryValue(route.query.page)) || 1)),
  { watch: [() => route.query.page] },
);

usePageSeo(() => ({
  title: 'Organizacije koje pomažu',
  description:
    'Firme, udruženja i druge organizacije koje pomažu u obnovi domova i pristale su da to bude javno.',
  canonicalQuery: {
    page:
      organizations.value && organizations.value.page > 1
        ? String(organizations.value.page)
        : undefined,
  },
}));
</script>

<template>
  <div>
    <SitePageHeader
      title="Organizacije koje pomažu"
      :crumbs="[{ label: 'Organizacije koje pomažu' }]"
    >
      Firme, udruženja i ekipe koje su pristale da njihova pomoć bude javna. Poređane su po abecedi,
      bez rangiranja.
    </SitePageHeader>

    <div class="shell">
      <UiAlert v-if="error" tone="error" title="Lista trenutno ne može da se prikaže.">
        {{ error.message }}
      </UiAlert>
      <template v-else-if="organizations">
        <ul v-if="organizations.items.length > 0" class="border-ink border-t-2">
          <li
            v-for="organization in organizations.items"
            :key="organization.slug"
            class="border-rule group hover:bg-sage focus-within:bg-sage relative flex gap-5 border-b py-6 sm:px-3"
          >
            <OrganizationLogo :organization="organization" class="h-16 w-16 sm:h-20 sm:w-20" />
            <div class="min-w-0 flex-1">
              <h2 class="text-h3">
                <NuxtLink
                  :to="`/organizacije/${organization.slug}`"
                  class="underline-offset-4 group-hover:underline after:absolute after:inset-0"
                  >{{ organization.name }}</NuxtLink
                >
              </h2>
              <p class="mt-1">{{ organization.businessActivity }}</p>
              <p class="text-small text-ink-soft mt-1.5">
                {{ organization.assistanceTypes.map((type) => HELP_GROUP_LABELS[type]).join(', ')
                }}<template v-if="organization.confirmedContributionCount > 0"
                  >. Potvrđena pomoć:
                  <span class="figures text-ink font-semibold">{{
                    organization.confirmedContributionCount
                  }}</span></template
                >
              </p>
            </div>
            <ChevronRight
              :size="22"
              class="text-ink-soft shrink-0 self-center"
              aria-hidden="true"
            />
          </li>
        </ul>
        <UiEmpty v-else title="Još nema objavljenih organizacija.">
          <p>Pojaviće se ovde kada neka od njih pomogne i pristane da se to zna.</p>
        </UiEmpty>
        <UiPagination
          :page="organizations.page"
          :total-pages="organizations.totalPages"
          label="Strane sa organizacijama"
          class="mt-8"
        />
      </template>

      <section
        aria-labelledby="join-title"
        class="border-ink mt-14 grid gap-5 border-2 bg-white p-6 sm:p-9 lg:grid-cols-[2fr_1fr] lg:items-center"
      >
        <div>
          <h2 id="join-title" class="text-h2 flex items-center gap-3">
            <Building2 :size="28" class="text-forest shrink-0" aria-hidden="true" />
            Vaša firma želi da pomogne?
          </h2>
          <p class="text-ink-soft mt-3 max-w-(--container-text)">
            Pomoć možete da ponudite i bez naloga. Ako ga otvorite, porodica će videti da je ponuda
            od organizacije, a Vi ćete na jednom mestu imati sve što ste ponudili.
          </p>
        </div>
        <UiButton to="/registracija?vrsta=organizacija" variant="secondary">
          Otvori nalog organizacije
        </UiButton>
      </section>
    </div>
  </div>
</template>
