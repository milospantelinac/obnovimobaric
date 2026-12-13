<script setup lang="ts">
import { toApiError } from '~/services/http';

const api = useApi();
const { token, isReady, forget } = useLinkToken();
const isRunning = ref(false);
const isDone = ref(false);
const error = ref('');

// Never by itself: programs that check links in e-mail would cancel offers.
async function cancel(): Promise<void> {
  isRunning.value = true;
  error.value = '';
  try {
    await api.offers.cancelByToken(token.value);
    isDone.value = true;
    forget();
  } catch (cause) {
    error.value = toApiError(cause).message;
  } finally {
    isRunning.value = false;
  }
}

usePageSeo({
  title: 'Otkazivanje ponude',
  description: 'Otkažite ponudu pomoći koju ste poslali.',
  noindex: true,
});
</script>

<template>
  <div>
    <SitePageHeader title="Otkazivanje ponude" :crumbs="[{ label: 'Otkazivanje ponude' }]" />
    <div class="shell">
      <div class="max-w-(--container-form)">
        <div v-if="isDone" role="status">
          <UiAlert tone="success" title="Ponuda je otkazana">
            Javili smo porodici. Hvala Vam što ste im rekli na vreme, pa mogu da potraže nekog
            drugog.
          </UiAlert>
          <UiButton to="/projekti" class="mt-6">Projekti obnove</UiButton>
        </div>
        <template v-else-if="token">
          <p class="text-lead">
            Da li želite da otkažete svoju ponudu? Porodica će dobiti obaveštenje da ipak ne možete
            da pomognete.
          </p>
          <p v-if="error" role="alert" class="text-danger mt-4 font-medium">{{ error }}</p>
          <div class="mt-7 flex flex-col gap-3 sm:flex-row">
            <UiButton :loading="isRunning" @click="cancel">Otkaži ponudu</UiButton>
            <UiButton to="/" variant="quiet">Ne, zadrži ponudu</UiButton>
          </div>
        </template>
        <UiAlert v-else-if="isReady" tone="warning" title="Link nije potpun">
          Otvorite ga ponovo iz poruke koju ste dobili kada ste poslali ponudu.
        </UiAlert>
        <template v-else>
          <p role="status">Trenutak…</p>
          <noscript>Za otkazivanje ponude uključite JavaScript u pregledaču.</noscript>
        </template>
      </div>
    </div>
  </div>
</template>
