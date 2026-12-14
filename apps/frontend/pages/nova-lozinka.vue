<script setup lang="ts">
import { LIMITS } from '@obnovimo/shared';

const api = useApi();
const session = useSessionStore();
const { token, isReady, forget } = useLinkToken();
const isDone = ref(false);

const form = useForm({
  initial: () => ({ password: '' }),
  schema: async () => {
    const { resetPasswordSchema } = await import('@obnovimo/shared/schemas');
    return {
      safeParse: (input: object) => resetPasswordSchema.safeParse({ ...input, token: token.value }),
    };
  },
  submit: ({ password }) => api.auth.resetPassword({ token: token.value, password }),
});

function onSent(): void {
  isDone.value = true;
  forget();
  // A new password ends every session, including one on this device.
  session.set(null);
}

usePageSeo({ title: 'Nova lozinka', description: 'Postavite novu lozinku.', noindex: true });
</script>

<template>
  <div>
    <SitePageHeader title="Nova lozinka" :crumbs="[{ label: 'Nova lozinka' }]" />
    <div class="shell">
      <div class="max-w-(--container-form)">
        <div v-if="isDone" role="status">
          <UiAlert tone="success" title="Lozinka je promenjena">
            Iz bezbednosnih razloga svi uređaji su odjavljeni. Prijavite se novom lozinkom.
          </UiAlert>
          <UiButton to="/prijava" size="lg" class="mt-6">Prijavi se</UiButton>
        </div>
        <UiForm v-else-if="token" :form="form" class="space-y-6" @sent="onSent">
          <UiPassword
            v-model="form.values.password"
            name="password"
            label="Nova lozinka"
            :hint="`Najmanje ${LIMITS.password.min} znakova. Najlakše se pamti nekoliko nepovezanih reči.`"
            autocomplete="new-password"
          />
          <UiCaptcha />
          <UiButton type="submit" size="lg" block :loading="form.isSubmitting.value">
            Sačuvaj novu lozinku
          </UiButton>
        </UiForm>
        <template v-else-if="isReady">
          <UiAlert tone="warning" title="Link nije potpun">
            Otvorite ga ponovo iz poruke ili zatražite novi.
          </UiAlert>
          <UiButton to="/zaboravljena-lozinka" class="mt-6">Zatraži novi link</UiButton>
        </template>
        <p v-else role="status">Trenutak…</p>
      </div>
    </div>
  </div>
</template>
