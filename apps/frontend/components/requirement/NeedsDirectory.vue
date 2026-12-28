<script setup lang="ts">
import {
  HELP_GROUP_LABELS,
  HELP_GROUPS,
  parseQuantity,
  pluralize,
  PLURALS,
  type RequirementType,
} from '@obnovimo/shared';

/**
 * "Potreban materijal" and "Potrebne usluge". Without filters it shows totals for each category; with
 * a category or any other filter it shows the single needs and the families that have them.
 */
const props = defineProps<{
  type: RequirementType;
  path: string;
  title: string;
  intro: string;
  seoDescription: string;
}>();

const FILTERS = [
  'q',
  'group',
  'category',
  'priority',
  'condition',
  'minQuantity',
  'maxQuantity',
  'settlement',
] as const;

const api = useApi();
const route = useRoute();
const { data: initiative } = useInitiative();
const { applied, draft, activeCount, apply } = useFilterForm(FILTERS);
const isMaterial = props.type === 'MATERIAL';
const isFiltered = computed(
  () => activeCount.value > 0 || firstQueryValue(route.query.page) !== '',
);

const { data: categories } = await useAsyncData('categories', () =>
  api.categories().catch(() => []),
);
const ownCategories = computed(() =>
  (categories.value ?? []).filter((category) => category.type === props.type),
);

const { data, error } = await useAsyncData(
  `directory:${props.type}`,
  async () => {
    if (!isFiltered.value) {
      const summaries = await (isMaterial
        ? api.requirements.materialSummary()
        : api.requirements.serviceSummary());
      return { summaries, needs: null };
    }
    const query = {
      ...apiQuery(applied.value, route.query),
      // People type "2,5". Something that isn't a number is ignored.
      minQuantity: parseQuantity(applied.value.minQuantity),
      maxQuantity: parseQuantity(applied.value.maxQuantity),
    };
    const needs = await (isMaterial
      ? api.requirements.materials(query)
      : api.requirements.services(query));
    return { summaries: null, needs };
  },
  { watch: [() => route.query] },
);

const groups = computed({
  get: () => splitFilter(draft.group),
  set: (next) => {
    draft.group = next.join(',');
  },
});
const groupOptions = HELP_GROUPS.filter((group) => group !== 'MATERIAL').map((group) => ({
  value: group.toLowerCase(),
  label: HELP_GROUP_LABELS[group],
}));
const settlements = computed(() => settlementOptions(initiative.value));

/** With exactly one category the page has a subject of its own, worth a title and an address. */
const category = computed(() =>
  ownCategories.value.find(({ slug }) => slug === applied.value.category),
);
const onlyCategory = computed(() => (activeCount.value === 1 ? category.value : undefined));

usePageSeo(() => ({
  title: onlyCategory.value ? `${onlyCategory.value.name}: kome je potrebno` : props.title,
  description: props.seoDescription,
  noindex: activeCount.value > 0 && !onlyCategory.value,
  canonicalQuery: {
    category: onlyCategory.value?.slug,
    page:
      data.value?.needs && data.value.needs.page > 1 ? String(data.value.needs.page) : undefined,
  },
}));
</script>

<template>
  <div>
    <SitePageHeader
      :title="title"
      :crumbs="
        onlyCategory
          ? [{ label: title, to: path }, { label: onlyCategory.name }]
          : [{ label: title }]
      "
    >
      <template #tabs><NeedsTabs /></template>
      {{ intro }}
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
            :hint="
              isMaterial
                ? 'Na primer: 120 x 140, dvoslojno, crvena'
                : 'Na primer: krov, zidanje, kamion'
            "
            optional
            :maxlength="100"
          />
        </template>
        <UiChoices
          v-if="!isMaterial"
          v-model="groups"
          name="group"
          legend="Vrsta usluge"
          :options="groupOptions"
        />
        <UiSelect
          v-model="draft.category"
          name="category"
          :label="isMaterial ? 'Materijal' : 'Struka ili posao'"
          placeholder="Sve"
          optional
          v-bind="
            isMaterial
              ? { options: ownCategories.map(({ slug, name }) => ({ value: slug, label: name })) }
              : { groups: categoryGroups(ownCategories) }
          "
        />
        <UiSelect
          v-model="draft.priority"
          name="priority"
          label="Prioritet"
          placeholder="Svi"
          optional
          :options="PRIORITY_OPTIONS"
        />
        <template v-if="isMaterial">
          <UiSelect
            v-model="draft.condition"
            name="condition"
            label="Stanje materijala"
            placeholder="Svejedno"
            optional
            :options="CONDITION_OPTIONS"
          />
          <fieldset>
            <legend class="font-semibold">Količina koja nedostaje</legend>
            <div class="mt-2 grid grid-cols-2 gap-3">
              <UiInput
                v-model="draft.minQuantity"
                name="minQuantity"
                label="Najmanje"
                inputmode="decimal"
                optional
                :maxlength="10"
              />
              <UiInput
                v-model="draft.maxQuantity"
                name="maxQuantity"
                label="Najviše"
                inputmode="decimal"
                optional
                :maxlength="10"
              />
            </div>
          </fieldset>
        </template>
        <UiSelect
          v-if="settlements.length > 1"
          v-model="draft.settlement"
          name="settlement"
          label="Mesto"
          placeholder="Sva mesta"
          optional
          :options="settlements"
        />
      </UiFilterPanel>

      <section aria-labelledby="results-title" class="min-w-0">
        <UiAlert v-if="error" tone="error" title="Lista trenutno ne može da se prikaže.">
          {{ error.message }}
        </UiAlert>

        <template v-else-if="data?.summaries">
          <h2 id="results-title" class="text-h3 mb-4">
            {{ isMaterial ? 'Ukupno po vrsti materijala' : 'Ukupno po vrsti posla' }}
          </h2>
          <CategoryIndex
            v-if="data.summaries.length > 0"
            :summaries="data.summaries"
            :path="path"
          />
          <UiEmpty
            v-else
            :title="
              isMaterial
                ? 'Trenutno ne nedostaje nijedan materijal.'
                : 'Trenutno nema traženih usluga.'
            "
          >
            <p>Nove potrebe se pojavljuju čim ih porodice objave.</p>
            <p><NuxtLink to="/projekti" class="link">Projekti obnove</NuxtLink></p>
          </UiEmpty>
          <p v-if="isMaterial && data.summaries.length > 0" class="text-small text-ink-soft mt-5">
            Sabiraju se samo iste jedinice mere i samo ono što još nije stiglo.
          </p>
          <p v-if="data.summaries.length > 0" class="mt-5">
            Pripremate veću donaciju? Pogledajte
            <NuxtLink to="/spisak-za-firme" class="link font-semibold">spisak za firme</NuxtLink>,
            sa svim potrebama na jednoj strani.
          </p>
        </template>

        <template v-else-if="data?.needs">
          <div role="status">
            <h2 id="results-title" class="text-h3">
              {{
                data.needs.total === 0
                  ? 'Nema takvih potreba'
                  : pluralize(data.needs.total, PLURALS.requirement)
              }}<template v-if="category && data.needs.total > 0">: {{ category.name }}</template>
            </h2>
          </div>
          <ul v-if="data.needs.items.length > 0" class="mt-4 space-y-4">
            <DirectoryItem v-for="need in data.needs.items" :key="need.id" :need="need" />
          </ul>
          <UiEmpty v-else title="Ništa ne odgovara ovim filterima." class="mt-5">
            <p>Pokušajte sa manje uslova ili sa opštijom rečju u pretrazi.</p>
            <p>
              <NuxtLink :to="path" class="link">{{
                isMaterial ? 'Sav potreban materijal' : 'Sve potrebne usluge'
              }}</NuxtLink>
            </p>
          </UiEmpty>
          <UiPagination
            :page="data.needs.page"
            :total-pages="data.needs.totalPages"
            label="Strane sa potrebama"
            class="mt-8"
          />
        </template>
      </section>
    </div>
  </div>
</template>
