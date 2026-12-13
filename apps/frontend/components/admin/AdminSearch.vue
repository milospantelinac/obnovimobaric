<script setup lang="ts">
import { FILTER_KEY } from '~/composables/useFilterForm';

/** Looks for something inside the current view. */
defineProps<{ label: string }>();
provide(FILTER_KEY, true);

const route = useRoute();
const text = ref(firstQueryValue(route.query.q));
watch(
  () => route.query.q,
  (value) => {
    text.value = firstQueryValue(value);
  },
);

function search(): void {
  const { page: _, q: __, ...others } = route.query;
  const wanted = text.value.trim();
  void navigateTo({ path: route.path, query: { ...others, ...(wanted && { q: wanted }) } });
}
</script>

<template>
  <form role="search" class="flex flex-wrap items-end gap-3" @submit.prevent="search">
    <div class="w-full sm:w-80">
      <UiInput v-model="text" name="q" type="search" :label="label" :maxlength="100" optional />
    </div>
    <UiButton type="submit" variant="secondary">Traži</UiButton>
  </form>
</template>
