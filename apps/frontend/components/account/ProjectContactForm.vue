<script setup lang="ts">
import {
  CONSENT_DOCUMENTS,
  CONTACT_METHOD_LABELS,
  CONTACT_METHODS,
  formatPhone,
  LIMITS,
  type OwnerContact,
} from '@obnovimo/shared';
import type { ProjectContactInput } from '@obnovimo/shared/schemas';

/** Who helpers should ask for, and whether they may see a phone number. */
const props = defineProps<{
  contact: OwnerContact | null;
  /** The private number from the account, so that nobody types it twice. */
  knownPhone?: string | null;
  submitLabel: string;
  save: (contact: ProjectContactInput) => Promise<void>;
}>();
const emit = defineEmits<{ saved: [] }>();
const phone = props.contact?.phone ?? props.knownPhone;

const form = useForm<ProjectContactInput>({
  initial: () => ({
    displayName: props.contact?.displayName ?? '',
    phone: phone ? formatPhone(phone) : '',
    preferredHours: props.contact?.preferredHours ?? '',
    preferredMethods: [...(props.contact?.preferredMethods ?? ['PHONE_CALL'])],
    publishPhone: props.contact?.isPublic ?? false,
  }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.projectContactSchema),
  submit: (values) => props.save(values),
});
const methods = CONTACT_METHODS.map((value) => ({ value, label: CONTACT_METHOD_LABELS[value] }));

useUnsavedChanges(() => form.isDirty.value);
</script>

<template>
  <UiForm :form="form" class="space-y-7" @sent="emit('saved')">
    <UiInput
      v-model="form.values.displayName"
      name="displayName"
      label="Ime koje će ljudi videti"
      hint="Može samo ime, ili na primer „Porodica Petrović”."
      :maxlength="LIMITS.displayName.max"
    />
    <UiInput
      v-model="form.values.phone"
      name="phone"
      type="tel"
      label="Broj telefona"
      autocomplete="tel"
      :optional="!form.values.publishPhone"
    />

    <div class="border-ink rounded-surface border-2 bg-white p-5">
      <p class="font-semibold">Da li broj sme da bude javan?</p>
      <p class="text-ink-soft mt-1.5">
        Ako jeste, ljudi mogu odmah da Vas pozovu. Ako nije, javljaju se preko obrasca na sajtu, a
        Vi onda pozovete njih.
      </p>
      <UiCheckbox
        v-model="form.values.publishPhone"
        name="publishPhone"
        :label="CONSENT_DOCUMENTS.PUBLIC_PHONE.text"
        class="mt-4"
      />
    </div>

    <UiInput
      v-model="form.values.preferredHours"
      name="preferredHours"
      label="Kada Vam odgovara da Vas zovu?"
      hint="Na primer: radnim danima posle 17 časova."
      optional
      :maxlength="80"
    />
    <UiChoices
      v-model="form.values.preferredMethods"
      name="preferredMethods"
      legend="Kako mogu da Vam se jave?"
      :options="methods"
      columns
    />
    <UiCaptcha />
    <UiButton type="submit" size="lg" class="w-full sm:w-auto" :loading="form.isSubmitting.value">{{
      submitLabel
    }}</UiButton>
  </UiForm>
</template>
