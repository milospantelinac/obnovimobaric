<script setup lang="ts">
import { Building2, HandHeart, LayoutDashboard, LogOut, Megaphone, Settings } from '@lucide/vue';
import type { Component } from 'vue';

/** Who is signed in, and the parts of their account as large tabs. */
const session = useSessionStore();
const route = useRoute();
const { isRunning, run } = useAction();
const { data: offers } = useMyOffers();

const name = computed(() => session.user?.displayName ?? '');
const initials = computed(() =>
  name.value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase('sr-Latn'))
    .join(''),
);

/** A family may offer something too, but it doesn't need one more choice in its menu. */
const offersHelp = computed(() =>
  (['PROVIDER', 'DONOR', 'ORGANIZATION'] as const).some((role) => session.hasRole(role)),
);

interface Tab {
  label: string;
  to: string;
  icon: Component;
  count?: number | undefined;
  exact?: boolean;
}
const tabs = computed<Tab[]>(() => [
  { label: 'Pregled', to: '/nalog', icon: LayoutDashboard, exact: true },
  { label: 'Pomoć koju nudim', to: '/nalog/ponude', icon: HandHeart, count: offers.value?.total },
  ...(session.hasRole('ORGANIZATION')
    ? [{ label: 'Organizacija', to: '/nalog/organizacija', icon: Building2 }]
    : []),
  ...(offersHelp.value
    ? [{ label: 'Moja javna ponuda', to: '/nalog/nudim-pomoc', icon: Megaphone }]
    : []),
  { label: 'Podešavanja', to: '/nalog/podesavanja', icon: Settings },
]);

const isCurrent = ({ to, exact }: Tab): boolean =>
  exact ? route.path === to : isWithin(route.path, to);
</script>

<template>
  <div class="border-rule rounded-surface overflow-hidden border bg-white">
    <div
      class="on-dark bg-forest flex flex-wrap items-center gap-x-4 gap-y-3 p-4 text-white sm:p-5"
    >
      <span
        class="bg-sage text-forest-dark flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-bold"
        aria-hidden="true"
        >{{ initials }}</span
      >
      <div class="min-w-0 flex-1">
        <p class="font-display text-h4 break-long font-bold">{{ name }}</p>
        <p class="text-small text-sage break-long">{{ session.user?.email }}</p>
      </div>
      <button
        type="button"
        class="rounded-control border-sage flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 border hover:underline sm:px-4"
        :disabled="isRunning"
        @click="run(() => session.logout())"
      >
        <LogOut :size="18" aria-hidden="true" />
        <!-- A telephone has room for the sign only; the words are still read aloud. -->
        <span class="sr-only sm:not-sr-only">Odjavi se</span>
      </button>
    </div>

    <nav aria-label="Nalog">
      <!-- Two in a row on a telephone; an odd one takes a whole row. -->
      <ul class="grid grid-cols-2 gap-2 p-2 sm:flex">
        <li v-for="tab in tabs" :key="tab.to" class="flex-1 last:odd:col-span-2">
          <NuxtLink
            :to="tab.to"
            :aria-current="isCurrent(tab) ? 'page' : undefined"
            class="rounded-control hover:bg-sage aria-[current=page]:border-forest aria-[current=page]:bg-sage aria-[current=page]:text-forest-dark flex h-full min-h-14 flex-col items-center justify-center gap-1 border-2 border-transparent px-1 py-1.5 text-center sm:min-h-16 sm:px-2 sm:py-2 aria-[current=page]:font-bold"
          >
            <component :is="tab.icon" :size="22" class="shrink-0" aria-hidden="true" />
            <span class="leading-snug">
              {{ tab.label }}
              <span
                v-if="tab.count"
                class="bg-forest figures text-small ml-1 rounded-full px-2 font-semibold text-white"
                >{{ tab.count }}</span
              >
            </span>
          </NuxtLink>
        </li>
      </ul>
    </nav>
  </div>
</template>
