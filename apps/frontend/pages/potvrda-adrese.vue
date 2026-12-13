<script setup lang="ts">
import { toApiError } from '~/services/http';

const api = useApi();
const session = useSessionStore();
const { token, isReady } = useLinkToken();
const state = ref<'waiting' | 'confirmed' | 'failed'>('waiting');
const message = ref('');

// One click less for people who aren't used to this: opening the link is the confirmation.
watch(
  [token, isReady],
  async ([value, ready]) => {
    if (!ready || state.value === 'confirmed') return;
    if (!value) {
      state.value = 'failed';
      message.value = 'Link nije potpun. Otvorite ga ponovo iz poruke.';
      return;
    }
    try {
      await api.auth.verifyEmail(value);
      state.value = 'confirmed';
      await session.load().catch(() => undefined);
    } catch (cause) {
      state.value = 'failed';
      message.value = toApiError(cause).message;
    }
  },
  { flush: 'post' },
);

usePageSeo({
  title: 'Potvrda adrese e-pošte',
  description: 'Potvrdite svoju adresu e-pošte.',
  noindex: true,
});
</script>

<template>
  <div>
    <SitePageHeader
      title="Potvrda adrese e-pošte"
      :crumbs="[{ label: 'Potvrda adrese e-pošte' }]"
    />
    <div class="shell">
      <div class="max-w-(--container-form)" aria-live="polite">
        <template v-if="state === 'confirmed'">
          <UiAlert tone="success" title="Adresa je potvrđena">
            Hvala. Sada na nju možemo da Vam šaljemo važna obaveštenja.
          </UiAlert>
          <UiButton :to="session.user ? '/nalog' : '/prijava'" size="lg" class="mt-6">
            {{ session.user ? 'Nastavi na moj nalog' : 'Prijavi se' }}
          </UiButton>
        </template>
        <template v-else-if="state === 'failed'">
          <UiAlert tone="warning" title="Adresa nije potvrđena">{{ message }}</UiAlert>
          <p class="text-ink-soft mt-5">
            Ako je link istekao, prijavite se i zatražite novi. Ako ste adresu već potvrdili, ne
            morate ništa da radite.
          </p>
          <UiButton :to="session.user ? '/nalog' : '/prijava'" variant="secondary" class="mt-5">
            {{ session.user ? 'Moj nalog' : 'Prijavi se' }}
          </UiButton>
        </template>
        <template v-else>
          <p>Potvrđujemo adresu…</p>
          <noscript>Za potvrdu adrese uključite JavaScript u pregledaču.</noscript>
        </template>
      </div>
    </div>
  </div>
</template>
