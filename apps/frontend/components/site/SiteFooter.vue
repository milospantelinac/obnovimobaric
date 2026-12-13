<script setup lang="ts">
const { initiative } = useAppConfig();
const { contactEmail, repositoryUrl } = useRuntimeConfig().public;
</script>

<template>
  <footer class="on-dark bg-forest-dark mt-20 text-white lg:mt-28">
    <div class="shell pt-12 lg:pt-16">
      <SiteOfficialHelp />
    </div>
    <div class="shell grid gap-12 py-12 lg:grid-cols-[1.3fr_2fr] lg:gap-20 lg:py-16">
      <div>
        <p class="flex items-center gap-3">
          <SiteMark class="h-10 w-10" />
          <span class="font-display text-h3 font-extrabold tracking-tight">{{
            initiative.name
          }}</span>
        </p>
        <p class="text-sage mt-5 max-w-(--container-text)">
          Nezavisna i neprofitna inicijativa. Ovo nije zvanična stranica nijedne državne ni
          opštinske institucije.
        </p>
        <p class="text-sage mt-4 max-w-(--container-text)">
          Preko ove platforme se ne prikuplja novac. Ako Vam neko u ime inicijative traži uplatu,
          <NuxtLink to="/prijava-zloupotrebe" class="text-white underline underline-offset-4"
            >prijavite nam to</NuxtLink
          >.
        </p>
      </div>

      <div class="grid gap-10 sm:grid-cols-3">
        <nav
          v-for="group in FOOTER_NAVIGATION"
          :key="group.title"
          :aria-labelledby="`footer-${group.title}`.replace(/\s/g, '-')"
        >
          <h2 :id="`footer-${group.title}`.replace(/\s/g, '-')" class="text-body font-bold">
            {{ group.title }}
          </h2>
          <ul class="mt-3">
            <li v-for="link in group.links" :key="link.to">
              <NuxtLink
                :to="link.to"
                class="text-sage flex min-h-11 items-center underline-offset-4 hover:text-white hover:underline"
                >{{ link.label }}</NuxtLink
              >
            </li>
            <template v-if="group.title === 'Inicijativa'">
              <li v-if="contactEmail">
                <a
                  :href="`mailto:${contactEmail}`"
                  class="text-sage flex min-h-11 items-center underline-offset-4 hover:text-white hover:underline"
                  >Kontakt</a
                >
              </li>
              <li v-if="repositoryUrl">
                <a
                  :href="repositoryUrl"
                  rel="noopener"
                  class="text-sage flex min-h-11 items-center underline-offset-4 hover:text-white hover:underline"
                  >Otvoreni kod</a
                >
              </li>
            </template>
          </ul>
        </nav>
      </div>
    </div>
  </footer>
</template>
