<script setup lang="ts">
import { type AdminProject, LIMITS } from '@obnovimo/shared';
import type { RedactProjectInput } from '@obnovimo/shared/schemas';

/** Takes private information out of public text. It isn't meant for correcting style. */
const props = defineProps<{ project: AdminProject }>();
const emit = defineEmits<{ changed: []; close: [] }>();

const api = useApi();
const notice = useNotice();
const isOpen = ref(true);
watch(isOpen, () => emit('close'));

const texts = () => ({
  title: props.project.title,
  description: props.project.description,
  damageDescription: props.project.damageDescription ?? '',
  assistanceSummary: props.project.assistanceSummary ?? '',
  completedWorkSummary: props.project.completedWorkSummary ?? '',
  approximateLocation: props.project.approximateLocation ?? '',
});
const before: Record<string, string> = texts();

const form = useForm({
  initial: () => ({ ...texts(), reason: '' }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.redactProjectSchema),
  submit: async ({ reason, ...values }) => {
    // Only what was changed, so that the record names exactly those fields.
    const changes = Object.fromEntries(
      Object.entries(values).filter(([name, value]) => value !== before[name]),
    );
    await api.admin.redact(props.project.id, { ...changes, reason } as RedactProjectInput);
  },
});
const changesAddress = computed(
  () => props.project.publishedAt !== null && form.values.title !== before.title,
);

function onSent(): void {
  notice.success('Tekst je izmenjen. Porodica je obaveštena.');
  emit('changed');
  isOpen.value = false;
}
</script>

<template>
  <UiDialog v-model="isOpen" title="Uklonite privatne podatke" :dirty="form.isDirty.value">
    <p class="mb-6">
      Obrišite samo ono što ne sme da bude javno: adresu, telefon, imena, broj računa. Sve drugo
      ispravlja porodica. Zatražite izmene ako treba više od toga.
    </p>
    <UiForm :form="form" class="space-y-6" @sent="onSent">
      <UiInput
        v-model="form.values.title"
        name="title"
        label="Naslov"
        :maxlength="LIMITS.title.max"
      />
      <UiAlert v-if="changesAddress" tone="info">
        Adresa stranice sadrži naslov, pa će se i ona promeniti. Stari linkovi više neće raditi.
      </UiAlert>
      <UiInput
        v-model="form.values.approximateLocation"
        name="approximateLocation"
        label="Približna lokacija"
        optional
        :maxlength="80"
      />
      <UiTextarea
        v-model="form.values.description"
        name="description"
        label="Šta se dogodilo i šta je oštećeno"
        :rows="7"
        :maxlength="LIMITS.description.max"
      />
      <UiTextarea
        v-if="before.damageDescription"
        v-model="form.values.damageDescription"
        name="damageDescription"
        label="Oštećenja po delovima kuće"
        optional
        :maxlength="LIMITS.longText.max"
      />
      <UiTextarea
        v-if="before.assistanceSummary"
        v-model="form.values.assistanceSummary"
        name="assistanceSummary"
        label="Koja pomoć bi najviše značila"
        optional
        :rows="4"
        :maxlength="LIMITS.longText.max"
      />
      <UiTextarea
        v-if="before.completedWorkSummary"
        v-model="form.values.completedWorkSummary"
        name="completedWorkSummary"
        label="Šta je do sada urađeno"
        optional
        :rows="4"
        :maxlength="LIMITS.longText.max"
      />
      <UiTextarea
        v-model="form.values.reason"
        name="reason"
        label="Šta ste uklonili i zašto?"
        hint="Porodica će ovo dobiti e-poštom. Nemojte ponavljati sam podatak."
        :rows="3"
        :maxlength="1000"
      />
      <UiCaptcha />
      <div class="flex flex-col gap-3 sm:flex-row">
        <UiButton type="submit" :loading="form.isSubmitting.value">Sačuvaj</UiButton>
        <UiButton variant="quiet" @click="isOpen = false">Odustani</UiButton>
      </div>
    </UiForm>
  </UiDialog>
</template>
