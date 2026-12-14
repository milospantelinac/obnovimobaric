<script setup lang="ts">
import { LIMITS } from '@obnovimo/shared';

const emit = defineEmits<{ changed: [] }>();
const api = useApi();
const notice = useNotice();
const session = useSessionStore();

const form = useForm({
  initial: () => ({ currentPassword: '', password: '' }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.changePasswordSchema),
  submit: (values) => api.auth.changePassword(values),
});

function onSent(): void {
  form.reset();
  notice.success('Lozinka je promenjena, a svi drugi uređaji su odjavljeni.');
  emit('changed');
}
</script>

<template>
  <UiForm :form="form" class="space-y-6" @sent="onSent">
    <!-- Password managers need to know which account the new password belongs to. -->
    <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- nobody sees it -->
    <input
      type="email"
      name="username"
      autocomplete="username"
      :value="session.user?.email"
      hidden
      readonly
    />
    <UiPassword
      v-model="form.values.currentPassword"
      name="currentPassword"
      label="Sadašnja lozinka"
      autocomplete="current-password"
    />
    <UiPassword
      v-model="form.values.password"
      name="password"
      label="Nova lozinka"
      :hint="`Najmanje ${LIMITS.password.min} znakova. Najlakše se pamti nekoliko nepovezanih reči.`"
      autocomplete="new-password"
    />
    <UiCaptcha />
    <UiButton type="submit" variant="secondary" :loading="form.isSubmitting.value"
      >Promeni lozinku</UiButton
    >
  </UiForm>
</template>
