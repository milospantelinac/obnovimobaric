<script setup lang="ts">
import { Eye, FileText, Layers, Monitor, Network, Smartphone, Tablet, X } from '@lucide/vue';
import {
  formatNumber,
  VISIT_DEVICE_LABELS,
  VISIT_SOURCE_LABELS,
  type VisitDevice,
  type VisitSource,
} from '@obnovimo/shared';

/** Who comes to the site, from where and with what. The filters apply to everything on the page. */
const api = useApi();
const route = useRoute();
const FILTERS = ['period', 'source', 'device', 'country'] as const;
const applied = computed(() => readFilters(route.query, FILTERS));
const period = computed(() => applied.value.period || '7d');

const {
  data: summary,
  error,
  status,
  refresh,
} = await useAsyncData('admin-visit-summary', () => api.admin.visitSummary(applied.value), {
  watch: [applied],
});
const {
  list,
  error: listError,
  isPending,
  reload,
} = await useAdminList('visits', FILTERS, api.admin.visits);

const PERIODS = [
  { label: '24 sata', value: '24h', name: 'Poslednja 24 sata', before: 'prethodna 24 sata' },
  { label: '7 dana', value: undefined, name: 'Poslednjih 7 dana', before: 'prethodnih 7 dana' },
  { label: '30 dana', value: '30d', name: 'Poslednjih 30 dana', before: 'prethodnih 30 dana' },
  { label: '90 dana', value: '90d', name: 'Poslednjih 90 dana', before: '' },
];
const currentPeriod = computed(
  () => PERIODS.find(({ value }) => (value ?? '7d') === period.value) ?? PERIODS[1]!,
);

/** The address of this page with one filter changed. The list starts again from the first page. */
function withFilter(key: (typeof FILTERS)[number], value: string | undefined) {
  const query = Object.fromEntries(
    Object.entries({ ...applied.value, [key]: value }).filter(([, entry]) => entry),
  ) as Record<string, string | undefined>;
  return { path: route.path, query };
}
const toggle = (key: 'source' | 'device' | 'country') => (value: string) =>
  withFilter(key, selected(key) === value ? undefined : value.toLowerCase());
const selected = (key: 'source' | 'device' | 'country'): string | undefined =>
  applied.value[key].toUpperCase() || undefined;

const periods = computed(() =>
  PERIODS.map(({ label, value }) => ({ label, query: withFilter('period', value).query })),
);

const sourceName = (key: string | null): string =>
  VISIT_SOURCE_LABELS[key as VisitSource] ?? 'Nepoznato';
const deviceName = (key: string | null): string =>
  VISIT_DEVICE_LABELS[key as VisitDevice] ?? 'Nepoznato';
const DEVICES: Record<string, typeof Monitor> = {
  MOBILE: Smartphone,
  TABLET: Tablet,
  DESKTOP: Monitor,
};

const active = computed(() =>
  [
    { key: 'country' as const, label: countryName(selected('country') ?? null) },
    { key: 'source' as const, label: sourceName(selected('source') ?? null) },
    { key: 'device' as const, label: deviceName(selected('device') ?? null) },
  ].filter(({ key }) => selected(key)),
);

const tiles = computed(() => {
  const numbers = summary.value;
  if (!numbers) return [];
  const change = changeSince(numbers.visits, numbers.previousVisits);
  const { before } = currentPeriod.value;
  return [
    {
      label: 'Posete',
      value: formatNumber(numbers.visits),
      hint: change && `${change} u odnosu na ${before}`,
      icon: Eye,
    },
    { label: 'Različite IP adrese', value: formatNumber(numbers.addresses), icon: Network },
    { label: 'Otvorene strane', value: formatNumber(numbers.pageViews), icon: FileText },
    {
      label: 'Strana po poseti',
      value: numbers.visits > 0 ? formatNumber(numbers.pageViews / numbers.visits, 1) : '–',
      icon: Layers,
    },
  ];
});
</script>

<template>
  <AdminPage title="Statistika poseta">
    <template #intro>
      Jedna poseta je sve što neko otvori bez pauze duže od pola sata. Administratori i roboti se ne
      broje, a podaci se brišu posle 90 dana.
    </template>

    <div class="space-y-3">
      <AdminViews label="Period" :views="periods" />
      <ul v-if="active.length > 0" class="flex flex-wrap gap-2" aria-label="Uključeni filteri">
        <li v-for="filter in active" :key="filter.key">
          <NuxtLink
            :to="withFilter(filter.key, undefined)"
            class="border-forest bg-sage rounded-control flex min-h-11 items-center gap-2 border px-3.5"
          >
            <CountryFlag v-if="filter.key === 'country'" :code="selected('country') ?? null" />
            <template v-else>{{ filter.label }}</template>
            <X :size="18" aria-hidden="true" />
            <span class="sr-only">, ukloni filter</span>
          </NuxtLink>
        </li>
      </ul>
    </div>

    <UiRequest :pending="!summary && status === 'pending'" :error="error" @retry="refresh()">
      <div
        v-if="summary"
        class="space-y-6"
        :class="{ 'opacity-60': status === 'pending' }"
        :aria-busy="status === 'pending'"
      >
        <dl
          class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <AdminTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
        </dl>
        <AdminPanel :title="`Posete: ${currentPeriod.name.toLowerCase()}`">
          <VisitChart :summary="summary" :label="`Posete, ${currentPeriod.name.toLowerCase()}`" />
        </AdminPanel>
        <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <VisitBreakdown
            title="Odakle su došli"
            :rows="summary.sources"
            :total="summary.visits"
            :name="sourceName"
            :to="toggle('source')"
            :selected="selected('source')"
          />
          <VisitBreakdown
            title="Država"
            :rows="summary.countries"
            :total="summary.visits"
            :name="countryName"
            :to="toggle('country')"
            :selected="selected('country')"
            without-name
          >
            <template #picture="{ row }"><CountryFlag :code="row.key" /></template>
          </VisitBreakdown>
          <VisitBreakdown
            title="Uređaj"
            :rows="summary.devices"
            :total="summary.visits"
            :name="deviceName"
            :to="toggle('device')"
            :selected="selected('device')"
          >
            <template #picture="{ row }">
              <component
                :is="DEVICES[row.key ?? ''] ?? Monitor"
                :size="20"
                class="text-forest shrink-0"
                aria-hidden="true"
              />
            </template>
          </VisitBreakdown>
          <VisitBreakdown
            title="Pregledač"
            :rows="summary.browsers"
            :total="summary.visits"
            :name="(key) => key ?? 'Nepoznat'"
          />
          <VisitBreakdown
            title="Operativni sistem"
            :rows="summary.systems"
            :total="summary.visits"
            :name="(key) => key ?? 'Nepoznat'"
          />
          <VisitBreakdown
            title="Prva otvorena strana"
            :rows="summary.pages"
            :total="summary.visits"
            :name="(key) => key ?? '–'"
          />
        </div>
      </div>
    </UiRequest>

    <section aria-labelledby="visits-title" class="pt-4">
      <h2 id="visits-title" class="text-h3">
        Pojedinačne posete<template v-if="list"> ({{ formatNumber(list.total) }})</template>
      </h2>
      <UiRequest :pending="isPending" :error="listError" class="mt-4 space-y-5" @retry="reload()">
        <template v-if="list">
          <ul v-if="list.items.length > 0" class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <VisitCard v-for="visit in list.items" :key="visit.id" :visit="visit" />
          </ul>
          <UiEmpty v-else title="Nema poseta u ovom prikazu" />
          <UiPagination :page="list.page" :total-pages="list.totalPages" label="Stranice poseta" />
        </template>
      </UiRequest>
    </section>
  </AdminPage>
</template>
