<script setup lang="ts">
import { ExternalLink } from '@lucide/vue';

/** The administration is a tool, not a part of the public site: no public menu and no footer. */
const { initiative } = useAppConfig();
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <a
      href="#sadrzaj"
      class="bg-forest-dark sr-only z-50 px-5 py-3 font-semibold text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >Pređi na sadržaj</a
    >
    <SiteLoading />
    <SiteDemoBanner />
    <header class="on-dark bg-forest-dark text-white">
      <div
        class="flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2 sm:px-6"
      >
        <NuxtLink to="/admin" class="flex min-h-11 items-center gap-3">
          <SiteMark class="h-8 w-8 shrink-0" />
          <span class="leading-snug">
            <span class="font-display block font-extrabold">{{ initiative.name }}</span>
            <span class="text-small text-sage block">Administracija</span>
          </span>
        </NuxtLink>
        <NuxtLink
          to="/"
          class="text-small flex min-h-11 items-center gap-2 underline underline-offset-4"
        >
          <ExternalLink :size="18" aria-hidden="true" /> Otvori sajt
        </NuxtLink>
      </div>
    </header>
    <main id="sadrzaj" tabindex="-1" class="flex flex-1 flex-col">
      <slot />
    </main>
    <UiNotice />
  </div>
</template>
