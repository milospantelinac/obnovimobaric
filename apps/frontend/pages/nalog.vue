<script setup lang="ts">
/** The frame around all account pages. A project has its own navigation, one level deeper. */
const session = useSessionStore();
const route = useRoute();
const { isRunning, run } = useAction();

const isProject = computed(() => route.path.startsWith('/nalog/projekti/'));
/** A family may offer something too, but it doesn't need one more choice in its menu. */
const offersHelp = computed(() =>
  (['PROVIDER', 'DONOR', 'ORGANIZATION'] as const).some((role) => session.hasRole(role)),
);
const items = computed(() =>
  session.isAdmin
    ? [
        { label: 'Administracija', to: '/admin' },
        { label: 'Podešavanja naloga', to: '/nalog/podesavanja' },
      ]
    : [
        { label: 'Pregled', to: '/nalog', exact: true },
        { label: 'Pomoć koju nudim', to: '/nalog/ponude' },
        ...(session.hasRole('ORGANIZATION')
          ? [{ label: 'Organizacija', to: '/nalog/organizacija' }]
          : []),
        ...(offersHelp.value ? [{ label: 'Moja javna ponuda', to: '/nalog/nudim-pomoc' }] : []),
        { label: 'Podešavanja', to: '/nalog/podesavanja' },
      ],
);
</script>

<template>
  <div class="shell pt-4 pb-16 lg:pb-24">
    <SectionNav v-if="!isProject" label="Nalog" :items="items">
      <li class="sm:ml-auto">
        <button
          type="button"
          class="link min-h-12 px-2 sm:px-3"
          :disabled="isRunning"
          @click="run(() => session.logout())"
        >
          Odjavi se
        </button>
      </li>
    </SectionNav>
    <AccountBanners class="mt-6" />
    <div :class="isProject ? 'mt-4' : 'mt-8'">
      <NuxtPage />
    </div>
  </div>
</template>
