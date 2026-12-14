<script setup lang="ts">
import { formatPhone, LIMITS, type UserProfile } from '@obnovimo/shared';
import type { UpdateProfileInput } from '@obnovimo/shared/schemas';

const props = defineProps<{ profile: UserProfile }>();
const emit = defineEmits<{ saved: [profile: UserProfile] }>();

const api = useApi();
const notice = useNotice();
let saved = props.profile;

const form = useForm<UpdateProfileInput>({
  initial: () => ({
    displayName: props.profile.displayName,
    phone: props.profile.phone ? formatPhone(props.profile.phone) : '',
    contactHours: props.profile.contactHours ?? '',
  }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.updateProfileSchema),
  submit: async (values) => {
    saved = await api.users.update(values);
  },
});
useUnsavedChanges(() => form.isDirty.value);

function onSent(): void {
  notice.success('Podaci su sačuvani.');
  emit('saved', saved);
}
</script>

<template>
  <UiForm :form="form" class="space-y-6" @sent="onSent">
    <UiInput
      v-model="form.values.displayName"
      name="displayName"
      label="Ime i prezime"
      autocomplete="name"
      :maxlength="LIMITS.displayName.max"
    />
    <UiInput
      v-model="form.values.phone"
      name="phone"
      type="tel"
      label="Telefon"
      hint="Nije javan. Da bi se video na stranici projekta, potrebna je posebna saglasnost u tom projektu."
      autocomplete="tel"
      optional
    />
    <UiInput
      v-model="form.values.contactHours"
      name="contactHours"
      label="Kada možemo da Vas pozovemo?"
      hint="Ako administrator ima pitanje u vezi sa projektom."
      optional
      :maxlength="80"
    />
    <UiCaptcha />
    <UiButton type="submit" :loading="form.isSubmitting.value">Sačuvaj</UiButton>
  </UiForm>
</template>
