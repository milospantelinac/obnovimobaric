<script setup lang="ts">
import { formatDate } from '@obnovimo/shared';

/** Things about the account that keep other things from working, until they are dealt with. */
const api = useApi();
const session = useSessionStore();
const { isRunning, run } = useAction();

const deletion = computed(() => session.user?.deletionScheduledFor ?? null);
const isUnverified = computed(() => session.user?.emailVerified === false);

function resend(): Promise<boolean> {
  return run(
    () => api.auth.resendVerification(),
    'Poslali smo novu poruku. Ako je ne vidite, pogledajte i u neželjenoj pošti.',
  );
}
function keepAccount(): Promise<boolean> {
  return run(async () => {
    session.set(await api.users.cancelDeletion());
  }, 'Brisanje je otkazano. Ako želite da broj telefona opet bude javan, ponovo ga uključite u projektu.');
}
</script>

<template>
  <div v-if="deletion || isUnverified" class="space-y-4">
    <UiAlert
      v-if="deletion"
      tone="warning"
      :title="`Nalog će biti obrisan ${formatDate(deletion)}`"
    >
      <p>Do tada niko ne može da vidi Vaše projekte, a brisanje možete da otkažete.</p>
      <UiButton variant="secondary" class="mt-4" :loading="isRunning" @click="keepAccount"
        >Otkaži brisanje naloga</UiButton
      >
    </UiAlert>
    <UiAlert v-if="isUnverified" tone="info" title="Potvrdite adresu e-pošte">
      <p>
        Poslali smo poruku na <strong class="break-long">{{ session.user?.email }}</strong>.
        Otvorite je i pritisnite dugme „Potvrdi adresu”. Bez toga projekat ne može da se objavi.
      </p>
      <div class="mt-3 flex flex-wrap gap-x-6">
        <button
          type="button"
          class="link min-h-11 font-semibold"
          :disabled="isRunning"
          @click="resend"
        >
          Pošalji ponovo
        </button>
        <NuxtLink to="/nalog/podesavanja#e-posta" class="link flex min-h-11 items-center"
          >Adresa nije tačna</NuxtLink
        >
      </div>
    </UiAlert>
  </div>
</template>
