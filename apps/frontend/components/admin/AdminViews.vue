<script setup lang="ts">
/** Ready-made filters as links: every queue has its own address. */
interface View {
  label: string;
  query: Record<string, string | undefined>;
  count?: number | undefined;
}
const props = defineProps<{ label: string; views: readonly View[] }>();
const route = useRoute();

/** The most specific view that matches the address. "All" has no filters, so it always matches. */
const current = computed(
  () =>
    [...props.views]
      .sort((a, b) => Object.keys(b.query).length - Object.keys(a.query).length)
      .find(({ query }) =>
        Object.entries(query).every(
          ([key, value]) => firstQueryValue(route.query[key]) === (value ?? ''),
        ),
      )?.label,
);
/** What somebody is looking for stays when they switch to another view. */
const search = computed(() => firstQueryValue(route.query.q));
</script>

<template>
  <nav :aria-label="label">
    <ul class="flex flex-wrap gap-2">
      <li v-for="view in views" :key="view.label">
        <NuxtLink
          :to="{ path: route.path, query: { ...view.query, ...(search && { q: search }) } }"
          :aria-current="view.label === current ? 'page' : undefined"
          class="border-field rounded-control hover:border-forest aria-[current=page]:border-forest aria-[current=page]:bg-forest flex min-h-11 items-center gap-2 border bg-white px-3.5 aria-[current=page]:font-semibold aria-[current=page]:text-white"
        >
          {{ view.label }}
          <span v-if="view.count" class="figures font-semibold">({{ view.count }})</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
