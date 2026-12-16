<script setup lang="ts">
import { ExternalLink, Landmark } from '@lucide/vue';

/**
 * Where money can be given: only accounts that their owners have published themselves. This site has
 * no account, and says so next to the links.
 */
const { officialDonations } = useAppConfig();
</script>

<template>
  <section v-if="officialDonations.length > 0" aria-labelledby="official-title">
    <h2 id="official-title" class="text-h3">Želite da uplatite novac?</h2>
    <p class="text-sage mt-2 max-w-(--container-text)">
      Mi nemamo račun i ne primamo uplate. Ovo su zvanične stranice organizacija koje su otvorile
      račun za pomoć. Broj računa pročitajte tamo, a ne iz poruka i objava.
    </p>
    <ul class="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      <li
        v-for="donation in officialDonations"
        :key="donation.url"
        class="rounded-surface text-ink border-sage hover:border-forest relative flex min-w-0 flex-col items-start gap-4 border-4 bg-white p-5"
      >
        <!-- The logo already says the name, and so does the link below. -->
        <!-- The same height for every logo, so that the names below them stay in one line. -->
        <span class="flex min-h-[7rem] items-center self-stretch">
          <img
            v-if="donation.logo"
            :src="donation.logo.src"
            alt=""
            :width="donation.logo.width"
            :height="donation.logo.height"
            loading="lazy"
            class="h-auto w-72 max-w-full"
            :class="{ 'bg-forest-dark rounded-control p-3': donation.logo.onDark }"
          />
          <span
            v-else
            class="bg-sage rounded-control text-forest flex h-14 w-14 shrink-0 items-center justify-center"
          >
            <Landmark :size="28" aria-hidden="true" />
          </span>
        </span>
        <span class="min-w-0">
          <a
            :href="donation.url"
            target="_blank"
            rel="noopener"
            class="font-display text-h4 block font-bold underline underline-offset-4 after:absolute after:inset-0"
            >{{ donation.name }}<span class="sr-only"> (otvara se u novoj kartici)</span></a
          >
          <span class="text-small mt-1 block">{{ donation.text }}</span>
          <span class="text-small text-ink-soft mt-1 flex items-center gap-1.5">
            <ExternalLink :size="16" class="shrink-0" aria-hidden="true" />
            {{ donation.site }}
          </span>
        </span>
      </li>
    </ul>
  </section>
</template>
