<script setup lang="ts">
import {
  ACCOUNT_TYPE_LABELS,
  type AccountType,
  CONSENT_DOCUMENTS,
  LIMITS,
  type SessionUser,
} from '@obnovimo/shared';
import type { RegisterInput } from '@obnovimo/shared/schemas';

const props = defineProps<{
  /** Empty when the person still has to say why they are here. */
  accountType: AccountType | null;
  /** When the page itself already decides what kind of account it is. */
  fixedType?: boolean;
  submitLabel?: string;
}>();
const emit = defineEmits<{ registered: [user: SessionUser] }>();

const api = useApi();
const session = useSessionStore();

const form = useForm<RegisterInput>({
  initial: () => ({
    accountType: props.accountType as AccountType,
    displayName: '',
    email: '',
    password: '',
    acceptTerms: false as true,
    acceptPrivacy: false as true,
    trap: '',
  }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.registerSchema),
  submit: async (values) => {
    session.set(await api.auth.register(values));
  },
});

const TYPES = [
  {
    value: 'FAMILY',
    label: ACCOUNT_TYPE_LABELS.FAMILY,
    hint: 'Oštećen je moj dom ili dom člana porodice.',
  },
  {
    value: 'DONOR',
    label: ACCOUNT_TYPE_LABELS.DONOR,
    hint: 'Nalog nije obavezan, ali sa njim vidite sve svoje ponude na jednom mestu.',
  },
  {
    value: 'PROVIDER',
    label: ACCOUNT_TYPE_LABELS.PROVIDER,
    hint: 'Firma ili privatno lice. Vaša ponuda i telefon biće na javnom spisku, pa porodice zovu Vas.',
  },
  {
    value: 'ORGANIZATION',
    label: ACCOUNT_TYPE_LABELS.ORGANIZATION,
    hint: 'Pomažemo materijalom, radom ili prevozom.',
  },
] as const;
const type = computed({
  get: () => form.values.accountType,
  set: (value) => {
    form.values.accountType = value;
  },
});
</script>

<template>
  <UiForm :form="form" class="space-y-6" @sent="emit('registered', session.user!)">
    <UiTrap v-model="form.values.trap" />
    <UiChoices
      v-if="!fixedType"
      v-model="type"
      name="accountType"
      legend="Zašto otvarate nalog?"
      :options="TYPES"
    />
    <UiInput
      v-model="form.values.displayName"
      name="displayName"
      label="Ime i prezime"
      hint="Vidimo ga samo mi. Ime koje će biti javno birate posebno."
      autocomplete="name"
      :maxlength="LIMITS.displayName.max"
    />
    <UiInput
      v-model="form.values.email"
      name="email"
      type="email"
      label="E-pošta"
      hint="Za prijavu i važna obaveštenja. Nikada nije javna."
      autocomplete="email"
    />
    <UiPassword
      v-model="form.values.password"
      name="password"
      label="Lozinka"
      :hint="`Najmanje ${LIMITS.password.min} znakova. Najlakše se pamti nekoliko nepovezanih reči.`"
      autocomplete="new-password"
    />
    <div class="space-y-4">
      <UiCheckbox v-model="form.values.acceptTerms as boolean" name="acceptTerms" required>
        {{ CONSENT_DOCUMENTS.TERMS_OF_USE.text }}
        <NuxtLink to="/uslovi-koriscenja" target="_blank" class="link"
          >Uslovi korišćenja<span class="sr-only"> (otvaraju se u novoj kartici)</span></NuxtLink
        >
      </UiCheckbox>
      <UiCheckbox v-model="form.values.acceptPrivacy as boolean" name="acceptPrivacy" required>
        {{ CONSENT_DOCUMENTS.PRIVACY_POLICY.text }}
        <NuxtLink to="/politika-privatnosti" target="_blank" class="link"
          >Politika privatnosti<span class="sr-only"> (otvara se u novoj kartici)</span></NuxtLink
        >
      </UiCheckbox>
    </div>
    <UiCaptcha />
    <UiButton type="submit" size="lg" block :loading="form.isSubmitting.value">
      {{ submitLabel ?? 'Otvori nalog' }}
    </UiButton>
  </UiForm>
</template>
