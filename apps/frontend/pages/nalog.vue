<script setup lang="ts">
/** The frame around all account pages. A project has its own navigation, one level deeper. */
const session = useSessionStore();
const route = useRoute();
const { isRunning, run } = useAction();

const isProject = computed(() => route.path.startsWith('/nalog/projekti/'));
// An administrator has no projects and no offers, so the plain menu is enough there.
const items = [
  { label: 'Administracija', to: '/admin' },
  { label: 'Podešavanja naloga', to: '/nalog/podesavanja' },
];
</script>

<template>
  <div class="shell pt-4 pb-16 lg:pb-24">
    <SectionNav v-if="!isProject && session.isAdmin" label="Nalog" :items="items">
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
    <AccountHeader v-else-if="!isProject" />
    <AccountBanners class="mt-6" />
    <div :class="isProject ? 'mt-4' : 'mt-8'">
      <NuxtPage />
    </div>
  </div>
</template>
