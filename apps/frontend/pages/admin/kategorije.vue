<script setup lang="ts">
import { Plus } from '@lucide/vue';
import {
  type AdminCategory,
  HELP_GROUP_LABELS,
  REQUIREMENT_TYPES,
  type RequirementType,
  UNITS,
} from '@obnovimo/shared';

const api = useApi();
const {
  data: categories,
  error,
  refresh,
} = await useAsyncData('admin-categories', () => api.admin.categories(), { default: () => [] });

const TITLES: Record<RequirementType, string> = { MATERIAL: 'Materijal', SERVICE: 'Usluge' };
const lists = computed(() =>
  REQUIREMENT_TYPES.map((type) => ({
    type,
    title: TITLES[type],
    items: categories.value.filter((category) => category.type === type),
  })),
);
const editing = shallowRef<{ type: RequirementType; category: AdminCategory | null } | null>(null);

const details = ({ type, group, defaultUnit, requirementCount }: AdminCategory): string =>
  [
    type === 'SERVICE' ? HELP_GROUP_LABELS[group] : defaultUnit && UNITS[defaultUnit].label,
    `potreba na sajtu: ${requirementCount}`,
  ]
    .filter(Boolean)
    .join(', ');
</script>

<template>
  <AdminPage title="Kategorije">
    <template #intro>
      Iz ovih spiskova porodice biraju šta im je potrebno. Kategorija se ne briše, već se
      isključuje, da bi stari projekti ostali celi.
    </template>
    <UiRequest :pending="false" :error="error" class="space-y-12" @retry="refresh()">
      <section v-for="list in lists" :key="list.type" :aria-label="list.title">
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h2 class="text-h3">{{ list.title }} ({{ list.items.length }})</h2>
          <UiButton variant="secondary" @click="editing = { type: list.type, category: null }">
            <template #icon><Plus :size="20" aria-hidden="true" /></template>
            {{ list.type === 'MATERIAL' ? 'Dodaj materijal' : 'Dodaj uslugu' }}
          </UiButton>
        </div>
        <ul class="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <li
            v-for="category in list.items"
            :key="category.id"
            class="border-rule rounded-surface flex min-w-0 flex-wrap items-center justify-between gap-x-4 border py-3 pr-4 pl-5"
            :class="category.isActive ? 'bg-white' : 'bg-sage'"
          >
            <div class="min-w-0 flex-[1_1_9rem]">
              <p class="font-semibold">
                {{ category.name
                }}<span v-if="!category.isActive" class="text-ink-soft font-normal">
                  (isključena)</span
                >
              </p>
              <p class="text-small text-ink-soft">{{ details(category) }}</p>
            </div>
            <button
              type="button"
              class="link min-h-11 shrink-0"
              @click="editing = { type: list.type, category }"
            >
              Izmeni<span class="sr-only">: {{ category.name }}</span>
            </button>
          </li>
        </ul>
      </section>
    </UiRequest>
    <AdminCategoryDialog
      v-if="editing"
      :type="editing.type"
      :category="editing.category"
      @changed="refresh()"
      @close="editing = null"
    />
  </AdminPage>
</template>
