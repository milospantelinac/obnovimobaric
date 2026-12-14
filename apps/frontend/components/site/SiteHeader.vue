<script setup lang="ts">
import { Menu, UserRound, X } from '@lucide/vue';

const { initiative } = useAppConfig();
const session = useSessionStore();
const route = useRoute();

const menu = useTemplateRef<HTMLDetailsElement>('menu');
watch(
  () => route.fullPath,
  () => {
    if (menu.value) menu.value.open = false;
  },
);

const account = computed(() =>
  session.isAdmin
    ? { label: 'Administracija', to: '/admin' }
    : session.user
      ? { label: 'Moj nalog', to: '/nalog' }
      : { label: 'Prijava', to: '/prijava' },
);

const isCurrent = ({ to, also = [] }: (typeof MAIN_NAVIGATION)[number]): boolean =>
  to === '/' ? route.path === '/' : [to, ...also].some((base) => isWithin(route.path, base));

function closeOnEscape(): void {
  if (!menu.value?.open) return;
  menu.value.open = false;
  menu.value.querySelector('summary')?.focus();
}
</script>

<template>
  <header class="border-rule relative z-30 border-b">
    <div
      class="shell flex min-h-18 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 lg:flex-nowrap"
    >
      <!-- On the narrowest phones the name takes two lines. With enlarged text the menu moves below it. -->
      <NuxtLink
        to="/"
        class="text-forest -ml-1 flex min-w-min flex-[1_1_7rem] items-center gap-2.5 p-1 lg:flex-none"
      >
        <SiteMark class="h-9 w-9 shrink-0" />
        <span
          class="font-display text-ink text-h4 sm:text-h3 leading-none font-extrabold tracking-tight"
          >{{ initiative.name }}</span
        >
      </NuxtLink>

      <nav aria-label="Glavna navigacija" class="hidden lg:block">
        <!-- The name of the site already leads to the first page, and here there is little room. -->
        <ul class="flex items-center">
          <li v-for="item in MAIN_NAVIGATION.slice(1)" :key="item.to">
            <NuxtLink
              :to="item.to"
              :aria-current="isCurrent(item) ? 'page' : undefined"
              class="hover:text-forest aria-[current=page]:text-forest text-small flex min-h-11 items-center px-2 font-medium xl:px-3 whitespace-nowrap underline-offset-8 hover:underline aria-[current=page]:underline aria-[current=page]:decoration-2"
              >{{ item.label }}</NuxtLink
            >
          </li>
        </ul>
      </nav>

      <div class="flex items-center gap-1.5 sm:gap-3">
        <NuxtLink
          :to="account.to"
          class="hover:text-forest text-small hidden min-h-11 items-center gap-1.5 px-2 font-medium whitespace-nowrap underline-offset-8 hover:underline md:flex"
        >
          <UserRound :size="20" aria-hidden="true" />
          {{ account.label }}
        </NuxtLink>
        <div v-if="!session.isAdmin" class="hidden sm:block">
          <UiButton to="/prijavi-stetu" class="whitespace-nowrap">Prijavi štetu</UiButton>
        </div>

        <!-- <details> opens even before the scripts arrive. -->
        <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- Escape -->
        <details ref="menu" class="group lg:hidden" @keydown.esc="closeOnEscape">
          <summary
            class="rounded-control border-forest text-forest block list-none border-2 font-semibold [&::-webkit-details-marker]:hidden"
          >
            <!-- Older Safari doesn't put the parts of a <summary> itself next to each other. -->
            <span class="flex min-h-11 items-center gap-2 px-3.5">
              <Menu :size="22" class="group-open:hidden" aria-hidden="true" />
              <X :size="22" class="hidden group-open:block" aria-hidden="true" />
              Meni
            </span>
          </summary>
          <nav
            aria-label="Glavna navigacija"
            class="border-rule bg-paper absolute inset-x-0 top-full border-b pb-6"
          >
            <ul class="shell">
              <li v-for="item in MAIN_NAVIGATION" :key="item.to" class="border-rule border-b">
                <NuxtLink
                  :to="item.to"
                  :aria-current="isCurrent(item) ? 'page' : undefined"
                  class="aria-[current=page]:text-forest flex min-h-14 items-center font-medium aria-[current=page]:font-bold"
                  >{{ item.label }}</NuxtLink
                >
              </li>
              <li class="border-rule border-b">
                <NuxtLink :to="account.to" class="flex min-h-14 items-center font-medium">{{
                  account.label
                }}</NuxtLink>
              </li>
              <li v-if="!session.isAdmin" class="pt-5 sm:hidden">
                <UiButton to="/prijavi-stetu" block>Prijavi štetu</UiButton>
              </li>
            </ul>
          </nav>
        </details>
      </div>
    </div>
  </header>
</template>
