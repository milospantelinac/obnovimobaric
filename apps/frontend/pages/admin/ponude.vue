<script setup lang="ts">
import { formatDate, formatPhone, formatRelativeDay, pluralize, PLURALS } from '@obnovimo/shared';

/** Families that somebody could call. What was offered, and by whom, stays with the family. */
const api = useApi();
const {
  data: families,
  error,
  status,
  refresh,
} = await useAsyncData('admin-waiting-offers', () => api.admin.waitingOffers());
</script>

<template>
  <AdminPage title="Ponude bez odgovora">
    <template #intro>
      Porodice koje duže od dva dana nisu odgovorile nekome ko želi da pomogne. Možete da ih
      pozovete ili im pišete. Ko je ponudio pomoć i šta, vidi samo porodica.
    </template>
    <UiRequest :pending="status === 'pending' && !families" :error="error" @retry="refresh()">
      <ul v-if="families?.length" class="grid gap-4 xl:grid-cols-2">
        <AdminCard v-for="family in families" :key="family.project.id">
          <template #state>
            <strong>{{ pluralize(family.offerCount, PLURALS.offer) }}</strong>
          </template>
          <template #date>najstarija: {{ formatRelativeDay(family.oldestAt) }}</template>
          <h2 class="text-h3">{{ family.project.title }}</h2>
          <p class="text-ink-soft">{{ cardLocation(family.project.location) }}</p>
          <p class="mt-3">{{ family.owner.displayName }}</p>
          <p>
            <a :href="`mailto:${family.owner.email}`" class="link break-long">{{
              family.owner.email
            }}</a>
          </p>
          <p v-if="family.publicPhone">
            <a :href="`tel:${family.publicPhone}`" class="link figures">{{
              formatPhone(family.publicPhone)
            }}</a>
          </p>
          <p v-else class="text-ink-soft">Broj telefona nije javan.</p>
          <p class="text-small text-ink-soft mt-3">
            <template v-if="family.remindedAt"
              >Podsetnik je poslat {{ formatDate(family.remindedAt) }}</template
            >
            <template v-else>Podsetnik još nije poslat.</template>
          </p>
          <template #actions>
            <NuxtLink
              :to="`/admin/projekti/${family.project.id}`"
              class="link flex min-h-11 items-center"
              >Otvori projekat<span class="sr-only">: {{ family.project.title }}</span></NuxtLink
            >
          </template>
        </AdminCard>
      </ul>
      <UiEmpty v-else title="Nijedna ponuda ne čeka duže od dva dana" />
    </UiRequest>
  </AdminPage>
</template>
