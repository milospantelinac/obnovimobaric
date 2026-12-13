<script setup lang="ts">
import { SlidersHorizontal } from '@lucide/vue';
import { FILTER_KEY } from '~/composables/useFilterForm';

/** Filters next to the results on a wide screen, and folded above them on a phone. */
defineProps<{ activeCount: number }>();
const emit = defineEmits<{ apply: [] }>();
const route = useRoute();
const panelId = useId();
const isOpen = ref(false);
provide(FILTER_KEY, true);

function onSubmit(): void {
  // On a phone the results are below. Folding the filters brings them into view.
  isOpen.value = false;
  emit('apply');
}
</script>

<template>
  <form
    role="search"
    method="get"
    :action="route.path"
    class="border-rule rounded-surface border bg-white"
    @submit.prevent="onSubmit"
  >
    <div class="p-5">
      <slot name="search" />
      <button
        type="button"
        class="link mt-3 flex min-h-11 items-center gap-2.5 font-semibold lg:hidden"
        :aria-expanded="isOpen"
        :aria-controls="panelId"
        @click="isOpen = !isOpen"
      >
        <SlidersHorizontal :size="20" aria-hidden="true" />
        {{ isOpen ? 'Sakrij filtere' : 'Još filtera' }}
        <span v-if="activeCount > 0" class="font-normal">({{ activeCount }} u upotrebi)</span>
      </button>
    </div>
    <div
      :id="panelId"
      class="border-rule space-y-5 border-t p-5 lg:block"
      :class="{ hidden: !isOpen }"
    >
      <slot />
    </div>
    <div class="border-rule flex flex-wrap items-center gap-3 border-t p-5">
      <UiButton type="submit" class="flex-1">Prikaži rezultate</UiButton>
      <NuxtLink
        v-if="activeCount > 0"
        :to="route.path"
        class="link flex min-h-11 items-center px-2 font-semibold"
        >Poništi filtere</NuxtLink
      >
    </div>
  </form>
</template>
