<script setup lang="ts">
import { ArrowRight, BrickWall, Hammer, House } from '@lucide/vue';
import { pluralize, type PluralForms } from '@obnovimo/shared';

/** The three ways into the lists, right after the introduction. A number that isn't known is left out. */
const props = defineProps<{
  families?: number | undefined;
  materials?: number | undefined;
  services?: number | undefined;
}>();

const count = (value: number | undefined, forms: PluralForms): string =>
  value ? pluralize(value, forms) : '';

const ways = computed(() => [
  {
    icon: House,
    title: 'Izaberite porodicu',
    text: 'Pogledajte čiji se dom obnavlja i šta još nedostaje. Pomozite u celini ili obezbedite samo jednu stavku.',
    count: count(props.families, [
      'porodica čeka pomoć',
      'porodice čekaju pomoć',
      'porodica čeka pomoć',
    ]),
    link: { label: 'Projekti obnove', to: '/projekti' },
    more: [],
  },
  {
    icon: BrickWall,
    title: 'Imam materijal',
    text: 'Crep, prozori, vrata, cement, izolacija, boje. Nov ili ispravan polovan, u celosti ili deo potrebne količine.',
    count: count(props.materials, ['stavka nedostaje', 'stavke nedostaju', 'stavki nedostaje']),
    link: { label: 'Potreban materijal', to: '/materijal' },
    more: [],
  },
  {
    icon: Hammer,
    title: 'Umem da radim',
    text: 'Majstori, vozači, inženjeri i vredne ruke. I jedan dan rada mnogo znači.',
    count: count(props.services, ['posao čeka', 'posla čekaju', 'poslova čeka']),
    link: { label: 'Potrebne usluge', to: '/usluge' },
    more: [
      { label: 'Prevoz i mehanizacija', to: '/usluge?group=transport,machinery' },
      { label: 'Stručna i volonterska pomoć', to: '/usluge?group=expert,volunteer' },
    ],
  },
]);
</script>

<template>
  <ul class="grid gap-4 md:grid-cols-3 md:gap-6 lg:gap-8">
    <li
      v-for="way in ways"
      :key="way.link.to"
      class="border-ink group hover:bg-sage rounded-surface relative flex flex-col border-2 bg-white p-5 sm:p-6 lg:p-8"
    >
      <h3 class="text-h3 flex items-center gap-3.5 md:block">
        <component
          :is="way.icon"
          :size="36"
          class="text-forest shrink-0 md:mb-4"
          aria-hidden="true"
        />
        {{ way.title }}
      </h3>
      <p class="text-ink-soft mt-2">{{ way.text }}</p>
      <ul v-if="way.more.length > 0" class="mt-2">
        <li v-for="link in way.more" :key="link.to">
          <NuxtLink
            :to="link.to"
            class="link text-small relative z-10 inline-flex min-h-11 items-center"
            >{{ link.label }}</NuxtLink
          >
        </li>
      </ul>
      <div class="mt-auto pt-3 md:pt-5">
        <p v-if="way.count" class="figures text-h4 font-display font-extrabold">{{ way.count }}</p>
        <!-- The link covers the whole card, except for the links above. -->
        <NuxtLink
          :to="way.link.to"
          class="text-forest inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4 group-hover:decoration-2 after:absolute after:inset-0"
        >
          {{ way.link.label }}
          <ArrowRight :size="20" class="shrink-0" aria-hidden="true" />
        </NuxtLink>
      </div>
    </li>
  </ul>
</template>
