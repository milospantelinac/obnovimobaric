<script setup lang="ts">
/**
 * The first screen of a new account. The link in the message is often opened in another tab or on
 * a telephone, and this tab doesn't hear of it, so it asks when the person says it is done.
 */
const api = useApi();
const route = useRoute();
const session = useSessionStore();
const { isRunning, run } = useAction();

const isStillWaiting = ref(false);
const next = computed(() => safeReturnPath(route.query.nastavi, '/nalog'));

async function leaveIfDone(): Promise<boolean> {
  if (!session.user) {
    await navigateTo({ path: '/prijava', query: { nastavi: next.value } }, { replace: true });
    return true;
  }
  if (!session.user.emailVerified) return false;
  await navigateTo(next.value, { replace: true });
  return true;
}

function check(): Promise<boolean> {
  return run(async () => {
    isStillWaiting.value = false;
    await session.load();
    if (!(await leaveIfDone())) isStillWaiting.value = true;
  });
}

function resend(): Promise<boolean> {
  return run(
    () => api.auth.resendVerification(),
    'Poslali smo novu poruku. Ako je ne vidite, pogledajte i u neželjenoj pošti.',
  );
}

onMounted(async () => {
  await session.ensure().catch(() => undefined);
  if (session.isKnown) await leaveIfDone();
});

usePageSeo({
  title: 'Potvrdite adresu e-pošte',
  description: 'Potvrdite svoju adresu e-pošte da biste nastavili.',
  noindex: true,
});
</script>

<template>
  <div>
    <SitePageHeader
      title="Potvrdite adresu e-pošte"
      :crumbs="[{ label: 'Potvrdite adresu e-pošte' }]"
    />
    <div class="shell pb-16 lg:pb-24">
      <div class="max-w-(--container-form)">
        <p v-if="!session.user" role="status" class="text-ink-soft">Učitavanje…</p>
        <template v-else>
          <p>
            Poslali smo poruku na <strong class="break-long">{{ session.user.email }}</strong>.
            Otvorite je i pritisnite dugme „Potvrdi adresu”, pa se vratite ovde.
          </p>
          <p class="text-ink-soft mt-3">
            Poruka nije stigla za nekoliko minuta? Pogledajte i neželjenu poštu (spam).
          </p>
          <div aria-live="polite">
            <UiAlert
              v-if="isStillWaiting"
              tone="warning"
              title="Adresa još nije potvrđena"
              class="mt-6"
            >
              Otvorite link iz poruke, pa pokušajte ponovo.
            </UiAlert>
          </div>
          <UiButton size="lg" class="mt-6" :loading="isRunning" @click="check"
            >Potvrdio/la sam adresu</UiButton
          >
          <div class="mt-5 flex flex-wrap gap-x-6">
            <button type="button" class="link min-h-11" :disabled="isRunning" @click="resend">
              Pošalji poruku ponovo
            </button>
            <NuxtLink to="/nalog/podesavanja#e-posta" class="link flex min-h-11 items-center"
              >Adresa nije tačna</NuxtLink
            >
            <button
              type="button"
              class="link min-h-11"
              :disabled="isRunning"
              @click="run(() => session.logout())"
            >
              Odjavi se
            </button>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
