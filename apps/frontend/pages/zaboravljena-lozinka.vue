<script setup lang="ts">
const api = useApi();
const isSent = ref(false);

const form = useForm({
  initial: () => ({ email: '' }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.forgotPasswordSchema),
  submit: ({ email }) => api.auth.forgotPassword(email),
});

usePageSeo({
  title: 'Zaboravljena lozinka',
  description: 'Zatražite link za postavljanje nove lozinke.',
  noindex: true,
});
</script>

<template>
  <div>
    <SitePageHeader
      title="Zaboravljena lozinka"
      :crumbs="[{ label: 'Prijava', to: '/prijava' }, { label: 'Zaboravljena lozinka' }]"
    />
    <div class="shell">
      <div class="max-w-(--container-form)">
        <div v-if="isSent" role="status">
          <UiAlert tone="success" title="Proverite e-poštu">
            <p>
              Ako postoji nalog sa adresom {{ form.values.email }}, poslali smo poruku sa linkom za
              novu lozinku. Link važi jedan sat.
            </p>
          </UiAlert>
          <p class="text-ink-soft mt-5">
            Poruka nije stigla za nekoliko minuta? Pogledajte i neželjenu poštu (spam), pa proverite
            da li ste tačno upisali adresu.
          </p>
          <UiButton variant="secondary" class="mt-5" @click="isSent = false">
            Pokušaj ponovo
          </UiButton>
        </div>
        <UiForm v-else :form="form" class="space-y-6" @sent="isSent = true">
          <UiInput
            v-model="form.values.email"
            name="email"
            type="email"
            label="E-pošta sa kojom ste otvorili nalog"
            autocomplete="username"
          />
          <UiCaptcha />
          <UiButton type="submit" size="lg" block :loading="form.isSubmitting.value">
            Pošalji link za novu lozinku
          </UiButton>
        </UiForm>
      </div>
    </div>
  </div>
</template>
