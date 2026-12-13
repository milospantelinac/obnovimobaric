<script setup lang="ts">
import { formatQuantity, type PublicRequirement } from '@obnovimo/shared';

/** On the page of a finished house: what arrived and which work was done, as the family confirmed it. */
const props = defineProps<{ requirements: PublicRequirement[] }>();

const groups = computed(() =>
  [
    { type: 'MATERIAL' as const, title: 'Materijal' },
    { type: 'SERVICE' as const, title: 'Radovi i usluge' },
  ]
    .map(({ type, title }) => ({
      title,
      items: props.requirements
        .filter((requirement) => requirement.type === type)
        .map(({ id, title: name, confirmedQuantity, unit }) => ({
          id,
          name,
          quantity: unit ? formatQuantity(confirmedQuantity, unit) : null,
        })),
    }))
    .filter(({ items }) => items.length > 0),
);
</script>

<template>
  <section aria-labelledby="arrived-title">
    <h2 id="arrived-title" class="text-h2">Šta je obezbeđeno</h2>
    <div class="max-w-(--container-text)">
      <div v-for="group in groups" :key="group.title" class="mt-8">
        <h3 class="border-ink text-h3 border-b-2 pb-3">{{ group.title }}</h3>
        <ul>
          <li
            v-for="item in group.items"
            :key="item.id"
            class="border-rule flex items-baseline gap-2 border-b py-3"
          >
            <span class="min-w-0">{{ item.name }}</span>
            <template v-if="item.quantity">
              <span class="leader" aria-hidden="true" />
              <span class="figures shrink-0 font-medium">{{ item.quantity }}</span>
            </template>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
