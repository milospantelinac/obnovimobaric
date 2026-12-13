<script setup lang="ts">
import { formatDate, type ProjectDetail } from '@obnovimo/shared';

/**
 * Three different things that are easy to confuse: what the family says, what an administrator has
 * read, and what somebody independent has really checked.
 */
const props = defineProps<{ project: ProjectDetail }>();
const isVerified = computed(() => props.project.damageVerification.status === 'VERIFIED');
</script>

<template>
  <section aria-labelledby="trust-title">
    <h2 id="trust-title" class="text-h4">Šta je provereno</h2>
    <dl class="text-small mt-3 space-y-3.5">
      <div>
        <dt class="font-semibold">Opis, fotografije i količine</dt>
        <dd class="text-ink-soft">Uneo ih je vlasnik projekta.</dd>
      </div>
      <div>
        <dt class="font-semibold">Pregled pre objavljivanja</dt>
        <dd class="text-ink-soft">
          <template v-if="project.reviewedAt">
            Administrator je pregledao tekst i fotografije
            <time :datetime="project.reviewedAt">{{ formatDate(project.reviewedAt) }}</time> Nije
            obilazio kuću.
          </template>
          <template v-else>Nije zabeležen.</template>
        </dd>
      </div>
      <div>
        <dt class="font-semibold">Nezavisna provera štete</dt>
        <dd class="text-ink-soft">
          <template v-if="isVerified && project.damageVerification.verifiedAt">
            Zabeležena
            <time :datetime="project.damageVerification.verifiedAt">{{
              formatDate(project.damageVerification.verifiedAt)
            }}</time>
            Izvor: {{ project.damageVerification.source }}
          </template>
          <template v-else>Nije obavljena ili nam nije dostavljena.</template>
        </dd>
      </div>
    </dl>
    <p class="text-small mt-4 flex flex-col gap-1">
      <NuxtLink to="/transparentnost" class="link py-1">Kako se projekti proveravaju</NuxtLink>
      <NuxtLink
        :to="{ path: '/prijava-zloupotrebe', query: { projekat: project.slug } }"
        class="link py-1"
        >Prijavite problem sa ovim projektom</NuxtLink
      >
    </p>
  </section>
</template>
