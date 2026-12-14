<script setup lang="ts">
const api = useApi();
const notice = useNotice();
const session = useSessionStore();

const form = useForm({
  initial: () => ({ email: '', password: '' }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.changeEmailSchema),
  submit: async (values) => {
    session.set(await api.auth.changeEmail(values));
  },
});

function onSent(): void {
  form.reset();
  notice.success('Adresa je promenjena. Poslali smo poruku na novu adresu, potvrdite je.');
}
</script>

<template>
  <UiForm :form="form" class="space-y-6" @sent="onSent">
    <UiInput
      v-model="form.values.email"
      name="email"
      type="email"
      label="Nova adresa e-pošte"
      autocomplete="email"
    />
    <UiPassword
      v-model="form.values.password"
      name="password"
      label="Vaša lozinka"
      autocomplete="current-password"
    />
    <UiCaptcha />
    <UiButton type="submit" variant="secondary" :loading="form.isSubmitting.value"
      >Promeni adresu</UiButton
    >
  </UiForm>
</template>
