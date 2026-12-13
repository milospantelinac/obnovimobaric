<script setup lang="ts">
import { ArrowRight, BrickWall, Hammer, HeartHandshake, Truck } from '@lucide/vue';

const KINDS = [
  {
    icon: BrickWall,
    title: 'Građevinski materijal',
    text: 'Crep, prozori, vrata, cement, izolacija, boje. Nov ili ispravan polovan materijal, u celosti ili deo potrebne količine.',
    link: { label: 'Materijal koji nedostaje', to: '/materijal' },
  },
  {
    icon: Hammer,
    title: 'Majstorske usluge',
    text: 'Zidari, krovopokrivači, električari, vodoinstalateri, keramičari i moleri. I jedan dan rada mnogo znači.',
    link: { label: 'Poslovi koji čekaju majstora', to: '/usluge?group=craft' },
  },
  {
    icon: Truck,
    title: 'Prevoz i mehanizacija',
    text: 'Kombi ili kamion za dopremu materijala, dizalica, bager, utovarivač, odvoz šuta.',
    link: { label: 'Gde je potrebno vozilo ili mašina', to: '/usluge?group=transport,machinery' },
  },
  {
    icon: HeartHandshake,
    title: 'Stručna i volonterska pomoć',
    text: 'Građevinski inženjeri i arhitekte, popis štete, čišćenje i pomoć na mestima koja su proglašena bezbednim.',
    link: { label: 'Gde je potrebna takva pomoć', to: '/usluge?group=expert,volunteer' },
  },
];
</script>

<template>
  <ul class="border-ink border-t-2">
    <li
      v-for="kind in KINDS"
      :key="kind.title"
      class="border-rule grid gap-x-8 gap-y-2 border-b py-6 md:grid-cols-[2fr_3fr] lg:grid-cols-[1.2fr_2fr_1.2fr] lg:items-baseline lg:py-7"
    >
      <h3 class="text-h3 flex items-center gap-3.5">
        <component :is="kind.icon" :size="26" class="text-forest shrink-0" aria-hidden="true" />
        {{ kind.title }}
      </h3>
      <p class="text-ink-soft">{{ kind.text }}</p>
      <p class="md:col-start-2 lg:col-start-3 lg:text-right">
        <NuxtLink
          :to="kind.link.to"
          class="link inline-flex min-h-11 items-center gap-2 font-semibold"
        >
          {{ kind.link.label }}
          <ArrowRight :size="18" aria-hidden="true" />
        </NuxtLink>
      </p>
    </li>
  </ul>
</template>
