<script setup lang="ts">
import {
  Building2,
  ChartColumn,
  ClipboardCheck,
  Flag,
  FolderOpen,
  HandHelping,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  ScrollText,
  Settings,
  Tags,
  Users,
  X,
} from '@lucide/vue';
import type { Component } from 'vue';

/** The frame around the administration, with the number of things that wait in each part. */
definePageMeta({ layout: 'admin' });

const api = useApi();
const route = useRoute();
const session = useSessionStore();
const { isRunning, run } = useAction();
const { data: overview } = useAsyncData('admin-overview', () => api.admin.overview());

interface Entry {
  label: string;
  to: string;
  icon: Component;
  count?: number | undefined;
}
const groups = computed<{ title: string; items: Entry[] }[]>(() => [
  {
    title: 'Pregled',
    items: [
      { label: 'Kontrolna tabla', to: '/admin', icon: LayoutDashboard },
      { label: 'Statistika poseta', to: '/admin/statistika', icon: ChartColumn },
    ],
  },
  {
    title: 'Za odlučivanje',
    items: [
      {
        label: 'Projekti',
        to: '/admin/projekti',
        icon: FolderOpen,
        count: overview.value?.pendingProjects,
      },
      {
        label: 'Ponude bez odgovora',
        to: '/admin/ponude',
        icon: MessageSquareText,
        count: overview.value?.waitingOffers,
      },
      { label: 'Prijave', to: '/admin/prijave', icon: Flag, count: overview.value?.openReports },
      {
        label: 'Ko nudi pomoć',
        to: '/admin/ponudjaci',
        icon: HandHelping,
        count: overview.value?.pendingProviders,
      },
      {
        label: 'Organizacije',
        to: '/admin/organizacije',
        icon: Building2,
        count: overview.value?.pendingOrganizations,
      },
    ],
  },
  {
    title: 'Evidencija',
    items: [
      { label: 'Korisnici', to: '/admin/korisnici', icon: Users },
      { label: 'Kategorije', to: '/admin/kategorije', icon: Tags },
      { label: 'Provere štete', to: '/admin/provere', icon: ClipboardCheck },
      { label: 'Dnevnik', to: '/admin/dnevnik', icon: ScrollText },
    ],
  },
]);

/** The address of the dashboard is also the beginning of all the others. */
const isCurrent = (to: string): boolean =>
  to === '/admin' ? route.path === to : isWithin(route.path, to);
const current = computed(
  () => groups.value.flatMap(({ items }) => items).find(({ to }) => isCurrent(to))?.label,
);

/** On a phone the menu is folded, and folds again after a choice. */
const isOpen = ref(false);
const menuId = useId();
watch(
  () => route.path,
  () => {
    isOpen.value = false;
  },
);

const item =
  'group rounded-control hover:bg-sage aria-[current=page]:bg-sage aria-[current=page]:text-forest-dark flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left leading-snug aria-[current=page]:font-bold';
</script>

<template>
  <div class="flex-1 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
    <div class="border-rule border-b bg-white lg:border-r lg:border-b-0">
      <button
        type="button"
        class="flex min-h-14 w-full items-center gap-3 px-4 font-semibold sm:px-6 lg:hidden"
        :aria-expanded="isOpen"
        :aria-controls="menuId"
        @click="isOpen = !isOpen"
      >
        <component :is="isOpen ? X : Menu" :size="22" aria-hidden="true" />
        Meni<template v-if="current">: {{ current }}</template>
      </button>
      <nav
        :id="menuId"
        aria-label="Administracija"
        class="space-y-6 px-3 pt-2 pb-6 sm:px-5 lg:sticky lg:top-0 lg:block lg:px-4 lg:py-6"
        :class="{ hidden: !isOpen }"
      >
        <div v-for="group in groups" :key="group.title">
          <p class="text-small text-ink-soft px-3 pb-1 font-semibold">{{ group.title }}</p>
          <ul class="space-y-0.5">
            <li v-for="entry in group.items" :key="entry.to">
              <NuxtLink
                :to="entry.to"
                :aria-current="isCurrent(entry.to) ? 'page' : undefined"
                :class="item"
              >
                <component
                  :is="entry.icon"
                  :size="20"
                  class="text-forest shrink-0"
                  aria-hidden="true"
                />
                <span class="min-w-0 flex-1">{{ entry.label }}</span>
                <span
                  v-if="entry.count"
                  class="bg-forest figures text-small rounded-full px-2 leading-snug font-semibold text-white"
                  >{{ entry.count }}<span class="sr-only"> na čekanju</span></span
                >
              </NuxtLink>
            </li>
          </ul>
        </div>
        <ul class="border-rule space-y-0.5 border-t pt-4">
          <li>
            <NuxtLink to="/nalog/podesavanja" :class="item">
              <Settings :size="20" class="text-ink-soft shrink-0" aria-hidden="true" />
              Moj nalog
            </NuxtLink>
          </li>
          <li>
            <button
              type="button"
              :class="item"
              :disabled="isRunning"
              @click="run(() => session.logout())"
            >
              <LogOut :size="20" class="text-ink-soft shrink-0" aria-hidden="true" />
              Odjavi se
            </button>
          </li>
        </ul>
      </nav>
    </div>
    <div class="min-w-0 px-4 pt-6 pb-16 sm:px-6 lg:px-10 lg:pt-9">
      <div class="max-w-(--container-page)">
        <NuxtPage />
      </div>
    </div>
  </div>
</template>
