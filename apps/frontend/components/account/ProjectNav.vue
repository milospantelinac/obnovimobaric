<script setup lang="ts">
import {
  ChevronRight,
  ClipboardList,
  Gift,
  Hammer,
  Images,
  ListChecks,
  type LucideIcon,
  MessageSquareText,
  Package,
  Phone,
} from '@lucide/vue';
import { pluralize, PLURALS } from '@obnovimo/shared';

/**
 * The parts of one project. On a computer a column next to the content; on a phone the first page of
 * the project is a list of them, and each part has a link back.
 */
defineProps<{ rows?: boolean }>();
const route = useRoute();
const { project } = useManagedProject();

const base = computed(() => `/nalog/projekti/${project.value.id}`);
const count = (type: 'MATERIAL' | 'SERVICE'): number =>
  project.value.requirements.filter(
    (need) => need.type === type && ['OPEN', 'PARTIALLY_FULFILLED'].includes(need.status),
  ).length;

const items = computed<{ label: string; to: string; icon: LucideIcon; note?: string }[]>(() => {
  const { images, openOffers, contact, publishedAt } = project.value;
  const materials = count('MATERIAL');
  const services = count('SERVICE');
  return [
    {
      label: 'Potreban materijal',
      to: `${base.value}/materijal`,
      icon: Package,
      ...(materials > 0 && { note: `još ${pluralize(materials, PLURALS.material)}` }),
    },
    {
      label: 'Potrebne usluge',
      to: `${base.value}/usluge`,
      icon: Hammer,
      ...(services > 0 && { note: `još ${pluralize(services, PLURALS.service)}` }),
    },
    ...(publishedAt
      ? [
          {
            label: 'Ponude pomoći',
            to: `${base.value}/ponude`,
            icon: MessageSquareText,
            ...(openOffers > 0 && { note: pluralize(openOffers, PLURALS.offer) }),
          },
          { label: 'Primljene donacije', to: `${base.value}/primljeno`, icon: Gift },
          { label: 'Napredak obnove', to: `${base.value}/napredak`, icon: ListChecks },
        ]
      : []),
    {
      label: 'Fotografije',
      to: `${base.value}/fotografije`,
      icon: Images,
      ...(images.length > 0 && { note: String(images.length) }),
    },
    { label: 'Podaci o šteti', to: `${base.value}/podaci`, icon: ClipboardList },
    {
      label: 'Javni kontakt',
      to: `${base.value}/kontakt`,
      icon: Phone,
      note: contact.isPublic ? 'broj je javan' : 'broj nije javan',
    },
  ];
});
</script>

<template>
  <nav aria-label="Delovi projekta">
    <ul :class="rows ? 'border-ink border-t-2' : 'space-y-0.5'">
      <li v-if="!rows">
        <NuxtLink
          :to="base"
          :aria-current="route.path === base ? 'page' : undefined"
          class="rounded-control aria-[current=page]:bg-sage hover:text-forest flex min-h-12 items-center px-3 font-semibold aria-[current=page]:font-bold"
          >Pregled projekta</NuxtLink
        >
      </li>
      <li v-for="item in items" :key="item.to" :class="{ 'border-rule border-b': rows }">
        <NuxtLink
          :to="item.to"
          :aria-current="route.path === item.to ? 'page' : undefined"
          class="hover:text-forest flex items-center gap-3"
          :class="
            rows
              ? 'min-h-16 py-2'
              : 'rounded-control aria-[current=page]:bg-sage min-h-12 px-3 py-1.5 aria-[current=page]:font-bold'
          "
        >
          <component :is="item.icon" :size="22" class="text-forest shrink-0" aria-hidden="true" />
          <span class="min-w-0 flex-1">
            <span :class="{ 'font-semibold': rows }">{{ item.label }}</span>
            <span v-if="item.note" class="text-small text-ink-soft block font-normal">{{
              item.note
            }}</span>
          </span>
          <ChevronRight v-if="rows" :size="22" class="text-ink-soft shrink-0" aria-hidden="true" />
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
