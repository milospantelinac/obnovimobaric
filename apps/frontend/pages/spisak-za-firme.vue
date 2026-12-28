<script setup lang="ts">
import { FileSpreadsheet, Printer } from '@lucide/vue';
import { formatDate, LIMITS, pluralForm, pluralize, PLURALS } from '@obnovimo/shared';

/**
 * Everything that is missing, on one page: for a company that prepares a larger donation, or wants to
 * take over a few houses. It can be printed, downloaded for Excel, or answered with one form.
 */
const api = useApi();
const route = useRoute();
const session = useSessionStore();
const notice = useNotice();

usePageSeo({
  title: 'Spisak potreba za firme',
  description:
    'Sav materijal i sve usluge koje porodicama nedostaju, na jednom spisku: po vrsti ili po kući, za štampu i za Excel. Firma može da preuzme više kuća odjednom.',
});

const { data, error, refresh } = await useAsyncData('company-list', async () =>
  (await api.requirements.all()).map(toCompanyNeed),
);
const needs = computed(() => data.value ?? []);
const today = formatDate(new Date());

const by = computed(() => (firstQueryValue(route.query.po) === 'kuca' ? 'kuca' : 'vrsta'));
const category = computed(() => firstQueryValue(route.query.vrsta));
const categories = computed(() => {
  const names = new Map(needs.value.map((need) => [need.categorySlug, need.category]));
  return [...names].map(([value, label]) => ({ value, label }));
});
const chosenCategory = computed({
  get: () => category.value,
  set: (vrsta) => {
    void navigateTo({ query: { ...route.query, vrsta: vrsta || undefined } }, { replace: true });
  },
});
const shown = computed(() =>
  category.value === ''
    ? needs.value
    : needs.value.filter(({ categorySlug }) => categorySlug === category.value),
);
const groups = computed(() => groupNeeds(shown.value, by.value));
const houses = (list: CompanyNeed[]): number => new Set(list.map(({ slug }) => slug)).size;
const HOUSES = ['kuća', 'kuće', 'kuća'] as const;
const VIEWS = [
  { label: 'Po vrsti', po: undefined },
  { label: 'Po kući', po: 'kuca' },
];

/* The choice survives signing in, but only in this tab. */
const STORAGE = 'ob_company_choice';
const chosen = ref<string[]>([]);
const chosenNeeds = computed(() => needs.value.filter(({ id }) => chosen.value.includes(id)));
const isFree = ({ arrangement }: CompanyNeed): boolean => arrangement !== 'FULL';

onMounted(() => {
  const saved = readStorage();
  chosen.value = needs.value
    .filter((need) => isFree(need) && saved.has(need.id))
    .map(({ id }) => id);
  watch(chosen, (ids) => {
    try {
      window.sessionStorage.setItem(STORAGE, ids.join(','));
    } catch {
      // Private windows of some browsers don't allow it. The page works without it.
    }
  });
});
function readStorage(): Set<string> {
  try {
    return new Set((window.sessionStorage.getItem(STORAGE) ?? '').split(','));
  } catch {
    return new Set();
  }
}

function choose(ids: string[], isChosen: boolean): void {
  const next = new Set(chosen.value);
  for (const id of ids) {
    if (isChosen) next.add(id);
    else next.delete(id);
  }
  if (next.size > LIMITS.needsPerBulkOffer) {
    notice.failure(
      `Odjednom može najviše ${LIMITS.needsPerBulkOffer} stavki. Ostale pošaljite posebno.`,
    );
    return;
  }
  chosen.value = [...next];
}
const freeIds = (list: CompanyNeed[]): string[] => list.filter(isFree).map(({ id }) => id);
const isWhole = (list: CompanyNeed[]): boolean =>
  freeIds(list).every((id) => chosen.value.includes(id));

const isOffering = ref(false);
async function offer(): Promise<void> {
  await session.ensure().catch(() => undefined);
  if (!session.user) {
    await navigateTo({ path: '/prijava', query: { nastavi: route.fullPath } });
    return;
  }
  if (!session.user.emailVerified) {
    await navigateTo(confirmAddressPage(route.fullPath));
    return;
  }
  isOffering.value = true;
}
async function onSent(): Promise<void> {
  chosen.value = [];
  await refresh();
}
function print(): void {
  window.print();
}
</script>

<template>
  <div>
    <SitePageHeader title="Spisak potreba za firme" :crumbs="[{ label: 'Spisak za firme' }]">
      Sve što porodicama nedostaje, na jednom mestu. Izaberite šta možete da obezbedite, za jednu
      ili za više kuća, i pošaljite jednu ponudu.
    </SitePageHeader>

    <div class="shell">
      <UiAlert v-if="error" tone="error" title="Spisak trenutno ne može da se prikaže.">
        {{ error.message }}
      </UiAlert>
      <template v-else>
        <p class="font-semibold">
          {{ pluralize(shown.length, PLURALS.requirement) }} za
          {{ pluralize(houses(shown), ['kuću', 'kuće', 'kuća']) }}, stanje na dan {{ today }}
        </p>
        <div class="no-print mt-5 flex flex-wrap items-end gap-x-6 gap-y-4">
          <nav aria-label="Raspored spiska">
            <ul class="border-forest rounded-control inline-flex overflow-hidden border-2 bg-white">
              <li
                v-for="view in VIEWS"
                :key="view.label"
                class="border-forest not-first:border-l-2"
              >
                <NuxtLink
                  :to="{ query: { ...route.query, po: view.po } }"
                  replace
                  :aria-current="by === (view.po ?? 'vrsta') ? 'true' : undefined"
                  class="text-forest hover:bg-sage aria-[current=true]:bg-forest flex min-h-12 items-center px-5 font-semibold -outline-offset-4 aria-[current=true]:text-white"
                  >{{ view.label }}</NuxtLink
                >
              </li>
            </ul>
          </nav>
          <UiSelect
            v-model="chosenCategory"
            name="vrsta"
            label="Samo jedna vrsta"
            placeholder="Sve"
            optional
            :options="categories"
            class="w-full sm:w-72"
          />
          <div class="flex flex-wrap gap-3">
            <UiButton href="/api/v1/requirements/export.xlsx" variant="secondary">
              <template #icon><FileSpreadsheet :size="20" aria-hidden="true" /></template>
              Preuzmi za Excel
            </UiButton>
            <UiButton variant="secondary" @click="print">
              <template #icon><Printer :size="20" aria-hidden="true" /></template>
              Odštampaj ili sačuvaj PDF
            </UiButton>
          </div>
        </div>

        <UiEmpty v-if="groups.length === 0" title="Trenutno ništa ne nedostaje" class="mt-8" />
        <section
          v-for="group in groups"
          :key="group.key"
          :aria-labelledby="`grupa-${group.key}`.replace(':', '-')"
          class="mt-10"
        >
          <div
            class="border-ink flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b-2 pb-2"
          >
            <h2 :id="`grupa-${group.key}`.replace(':', '-')" class="text-h3">
              <NuxtLink v-if="group.to" :to="group.to" class="hover:underline">{{
                group.title
              }}</NuxtLink>
              <template v-else>{{ group.title }}</template>
            </h2>
            <button
              v-if="freeIds(group.needs).length > 0"
              type="button"
              class="link no-print min-h-11"
              @click="choose(freeIds(group.needs), !isWhole(group.needs))"
            >
              {{ isWhole(group.needs) ? 'Poništi izbor' : 'Izaberi sve'
              }}<span class="sr-only">: {{ group.title }}</span>
            </button>
          </div>
          <ul>
            <li v-for="need in group.needs" :key="need.id" class="border-rule border-b py-3">
              <div class="flex gap-3">
                <input
                  v-if="isFree(need)"
                  :id="`stavka-${need.id}`"
                  type="checkbox"
                  class="tick no-print mt-0.5 shrink-0"
                  :checked="chosen.includes(need.id)"
                  @change="
                    choose([need.id], ($event.target as HTMLInputElement).checked);
                    ($event.target as HTMLInputElement).checked = chosen.includes(need.id);
                  "
                />
                <div class="grid min-w-0 flex-1 gap-x-6 md:grid-cols-[minmax(0,1fr)_16rem]">
                  <div class="min-w-0">
                    <component
                      :is="isFree(need) ? 'label' : 'p'"
                      :for="isFree(need) ? `stavka-${need.id}` : undefined"
                      class="font-semibold"
                      >{{ need.title
                      }}<template v-if="remainingText(need)"
                        >, <span class="figures">{{ remainingText(need) }}</span></template
                      ></component
                    >
                    <p v-if="need.details" class="user-text text-small text-ink-soft">
                      {{ need.details }}
                    </p>
                    <div class="mt-1 flex flex-wrap gap-2 empty:hidden">
                      <ArrangementTag :need="need" />
                      <PriorityTag :priority="need.priority" />
                    </div>
                  </div>
                  <p class="text-small text-ink-soft">
                    <template v-if="by === 'kuca'">{{ need.category }}</template>
                    <NuxtLink v-else :to="`/projekti/${need.slug}`" class="link"
                      >{{ need.project }}, {{ need.place }}</NuxtLink
                    >
                  </p>
                </div>
              </div>
            </li>
          </ul>
        </section>

        <div
          v-if="chosen.length > 0"
          class="border-ink bg-paper no-print sticky bottom-0 z-20 mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t-2 py-3"
        >
          <p role="status">
            <strong class="figures"
              >{{ pluralForm(chosen.length, ['Izabrana', 'Izabrane', 'Izabrano']) }}
              {{ pluralize(chosen.length, PLURALS.material) }}</strong
            >
            ({{ pluralize(houses(chosenNeeds), HOUSES) }})
          </p>
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button type="button" class="link min-h-11" @click="chosen = []">Poništi izbor</button>
            <UiButton @click="offer">Možemo da obezbedimo</UiButton>
          </div>
        </div>
      </template>
    </div>

    <LazyBulkOfferDialog
      v-if="isOffering"
      :needs="chosenNeeds"
      @sent="onSent"
      @close="isOffering = false"
    />
  </div>
</template>
