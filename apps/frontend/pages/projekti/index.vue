<script setup lang="ts">
import { HELP_GROUP_LABELS, HELP_GROUPS, pluralize, PLURALS } from '@obnovimo/shared';

const FILTERS = [
  'q',
  'type',
  'category',
  'priority',
  'status',
  'published',
  'settlement',
  'sort',
] as const;

const api = useApi();
const route = useRoute();
const { initiative: app } = useAppConfig();
const { data: initiative } = useInitiative();
const { applied, draft, activeCount, apply } = useFilterForm(FILTERS);

const { data: categories } = await useAsyncData('categories', () =>
  api.categories().catch(() => []),
);
const { data: projects, error } = await useAsyncData(
  'projects',
  () => api.projects.list(apiQuery(applied.value, route.query)),
  { watch: [() => route.query] },
);

const types = computed({
  get: () => splitFilter(draft.type),
  set: (next) => {
    draft.type = next.join(',');
  },
});
const typeOptions = HELP_GROUPS.map((group) => ({
  value: group.toLowerCase(),
  label: HELP_GROUP_LABELS[group],
}));
const settlements = computed(() => settlementOptions(initiative.value));

usePageSeo(() => ({
  title: 'Projekti obnove',
  description: `Domovi u ${app.place.locative} koji se obnavljaju. Pogledajte koji materijal i koje usluge su potrebni i javite se porodici.`,
  noindex: activeCount.value > 0,
  canonicalQuery: {
    page: projects.value && projects.value.page > 1 ? String(projects.value.page) : undefined,
  },
}));
</script>

<template>
  <div>
    <SitePageHeader title="Projekti obnove" :crumbs="[{ label: 'Projekti obnove' }]">
      <template #tabs><NeedsTabs /></template>
      Svaka porodica ima svoj projekat. Izaberite kome i čime možete da pomognete.
    </SitePageHeader>

    <div
      class="shell grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[19rem_1fr] lg:gap-10"
    >
      <UiFilterPanel :active-count="activeCount" @apply="apply">
        <template #search>
          <UiInput
            v-model="draft.q"
            name="q"
            type="search"
            label="Pretraga"
            hint="Na primer: crep, prozori, krov"
            optional
            :maxlength="100"
          />
        </template>
        <UiChoices
          v-model="types"
          name="type"
          legend="Vrsta potrebne pomoći"
          :options="typeOptions"
        />
        <UiSelect
          v-model="draft.category"
          name="category"
          label="Kategorija materijala ili usluge"
          placeholder="Sve kategorije"
          optional
          :groups="categoryGroups(categories ?? [])"
        />
        <UiSelect
          v-model="draft.priority"
          name="priority"
          label="Prioritet"
          placeholder="Svi"
          optional
          :options="PRIORITY_OPTIONS"
        />
        <UiSelect
          v-model="draft.status"
          name="status"
          label="Status projekta"
          placeholder="Svi projekti"
          optional
          :options="PROJECT_STATUS_OPTIONS"
        />
        <UiSelect
          v-model="draft.published"
          name="published"
          label="Datum objave"
          placeholder="Bilo kada"
          optional
          :options="PUBLISHED_OPTIONS"
        />
        <UiSelect
          v-if="settlements.length > 1"
          v-model="draft.settlement"
          name="settlement"
          label="Mesto"
          placeholder="Sva mesta"
          optional
          :options="settlements"
        />
        <UiSelect
          v-model="draft.sort"
          name="sort"
          label="Redosled"
          optional
          :options="SORT_OPTIONS"
        />
      </UiFilterPanel>

      <section aria-labelledby="results-title" class="min-w-0">
        <UiAlert v-if="error" tone="error" title="Projekti trenutno ne mogu da se prikažu.">
          {{ error.message }}
        </UiAlert>
        <template v-else-if="projects">
          <div role="status">
            <h2 id="results-title" class="text-h3">
              {{
                projects.total === 0
                  ? 'Nema takvih projekata'
                  : pluralize(projects.total, PLURALS.project)
              }}
            </h2>
          </div>
          <div
            v-if="projects.items.length > 0"
            class="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            <ProjectCard
              v-for="(project, index) in projects.items"
              :key="project.id"
              :project="project"
              :eager="index < 3"
            />
          </div>
          <UiEmpty
            v-else-if="activeCount > 0"
            title="Nijedan projekat ne odgovara ovim filterima."
            class="mt-5"
          >
            <p>Pokušajte sa manje uslova ili sa opštijom rečju u pretrazi.</p>
            <p><NuxtLink to="/projekti" class="link">Prikaži sve projekte</NuxtLink></p>
          </UiEmpty>
          <UiEmpty v-else title="Još nema objavljenih projekata." class="mt-5">
            <p>
              Ako je Vaš dom oštećen,
              <NuxtLink to="/prijavi-stetu" class="link">prijavite štetu</NuxtLink> i Vaš projekat
              će biti prvi.
            </p>
          </UiEmpty>
          <UiPagination
            :page="projects.page"
            :total-pages="projects.totalPages"
            label="Strane sa projektima"
            class="mt-10"
          />
        </template>
      </section>
    </div>
  </div>
</template>
