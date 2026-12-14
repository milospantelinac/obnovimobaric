<script setup lang="ts">
import {
  CONSENT_DOCUMENTS,
  formatPhone,
  HELP_GROUP_LABELS,
  HELP_GROUPS,
  LIMITS,
  type OwnOrganization,
} from '@obnovimo/shared';
import type { OrganizationInput } from '@obnovimo/shared/schemas';
import { toApiError } from '~/services/http';

const api = useApi();
const notice = useNotice();
const { isRunning, run } = useAction();

usePageSeo(() => ({
  title: 'Profil organizacije',
  description: 'Profil kompanije ili organizacije.',
  noindex: true,
}));

const { data: organization, error } = await useAsyncData('my-organization', () =>
  api.organizations.mine().catch((cause: unknown) => {
    // No profile yet. That is the beginning, not a failure.
    if (toApiError(cause).statusCode === 404) return null;
    throw cause;
  }),
);
if (error.value) throw toPageError(error.value);

const toValues = (source: OwnOrganization | null): OrganizationInput => ({
  name: source?.name ?? '',
  businessActivity: source?.businessActivity ?? '',
  description: source?.description ?? '',
  assistanceTypes: [...(source?.assistanceTypes ?? [])],
  website: source?.website ?? '',
  contactPhone: source?.contactPhone ? formatPhone(source.contactPhone) : '',
  contactEmail: source?.contactEmail ?? '',
  contactPublic: source?.contactPublic ?? false,
  recognitionConsent: source?.recognitionConsent ?? false,
});
const form = useForm<OrganizationInput>({
  initial: () => toValues(organization.value ?? null),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.organizationSchema),
  submit: async (values) => {
    organization.value = await api.organizations.save(values);
  },
});
useUnsavedChanges(() => form.isDirty.value);
const groups = HELP_GROUPS.map((value) => ({ value, label: HELP_GROUP_LABELS[value] }));

/** The address of the picture stays the same, so the browser has to be told that it changed. */
const logoVersion = ref(0);
async function changeLogo([file]: File[]): Promise<void> {
  if (!file) return;
  await run(async () => {
    const photo = await preparePhoto(file);
    const problem = photoProblem(photo);
    if (problem) {
      notice.failure(problem);
      return;
    }
    const data = new FormData();
    data.append('file', photo, 'logotip');
    organization.value = await api.organizations.uploadLogo(data);
    logoVersion.value += 1;
    notice.success('Logotip je sačuvan. Pregledaćemo ga pre objavljivanja.');
  });
}
function removeLogo(): Promise<boolean> {
  return run(async () => {
    organization.value = await api.organizations.deleteLogo();
  }, 'Logotip je obrisan.');
}
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Profil organizacije</h1>
    <p class="text-lead text-ink-soft mt-3 max-w-(--container-text)">
      Da bi porodice znale ko im nudi pomoć. Profil pregledamo pre objavljivanja i nije mesto za
      reklamu.
    </p>

    <UiAlert v-if="organization?.status === 'PUBLISHED'" tone="success" class="mt-6">
      Profil je javan.
      <NuxtLink :to="`/organizacije/${organization.slug}`" class="link">Pogledajte ga</NuxtLink>.
      Posle veće izmene čeka novi pregled.
    </UiAlert>
    <UiAlert v-else-if="organization?.status === 'PENDING_REVIEW'" tone="info" class="mt-6">
      Profil čeka pregled. Za to vreme već možete da nudite pomoć u ime organizacije.
    </UiAlert>
    <UiAlert
      v-else-if="organization?.status === 'HIDDEN'"
      tone="warning"
      title="Profil nije javan"
      class="mt-6"
    >
      <p class="user-text">{{ organization.reviewNote }}</p>
      <p>Kada ga ispravite i sačuvate, ponovo ćemo ga pregledati.</p>
    </UiAlert>

    <section v-if="organization" aria-labelledby="logo-title" class="mt-8">
      <h2 id="logo-title" class="text-h3">Logotip</h2>
      <div class="mt-4 flex flex-wrap items-center gap-5">
        <OrganizationLogo :organization="organization" :version="logoVersion" class="h-28 w-28" />
        <div>
          <PhotoPicker
            :label="organization.hasLogo ? 'Zameni logotip' : 'Dodaj logotip'"
            secondary
            single
            @pick="changeLogo"
          />
          <button
            v-if="organization.hasLogo"
            type="button"
            class="link ml-4 min-h-11"
            :disabled="isRunning"
            @click="removeLogo"
          >
            Obriši
          </button>
        </div>
      </div>
    </section>

    <UiForm
      :form="form"
      class="mt-10 max-w-(--container-form) space-y-7"
      @sent="notice.success('Profil je sačuvan.')"
    >
      <UiInput
        v-model="form.values.name"
        name="name"
        label="Naziv"
        autocomplete="organization"
        :maxlength="LIMITS.organizationName.max"
      />
      <UiInput
        v-model="form.values.businessActivity"
        name="businessActivity"
        label="Čime se bavite?"
        hint="Na primer: stovarište građevinskog materijala."
        :maxlength="150"
      />
      <UiChoices
        v-model="form.values.assistanceTypes"
        name="assistanceTypes"
        legend="Kako možete da pomognete?"
        :options="groups"
        columns
      />
      <UiTextarea
        v-model="form.values.description"
        name="description"
        label="Još nešto o Vama"
        optional
        :rows="4"
        :maxlength="1500"
      />
      <UiInput
        v-model="form.values.website"
        name="website"
        type="url"
        label="Veb-sajt"
        autocomplete="url"
        optional
        :maxlength="200"
      />
      <div class="grid gap-x-6 gap-y-7 sm:grid-cols-2">
        <UiInput
          v-model="form.values.contactPhone"
          name="contactPhone"
          type="tel"
          label="Telefon"
          autocomplete="tel"
          optional
        />
        <UiInput
          v-model="form.values.contactEmail"
          name="contactEmail"
          type="email"
          label="E-pošta"
          autocomplete="email"
          optional
        />
      </div>
      <UiCheckbox
        v-model="form.values.contactPublic"
        name="contactPublic"
        label="Telefon i e-pošta mogu da se vide na javnom profilu"
      />
      <UiCheckbox
        v-model="form.values.recognitionConsent"
        name="recognitionConsent"
        :label="CONSENT_DOCUMENTS.PUBLIC_RECOGNITION.text"
        hint="Bez nje niko neće videti da je pomoć stigla od Vas, a naziv neće biti ni na spisku organizacija koje pomažu."
      />
      <UiCaptcha />
      <UiButton
        type="submit"
        size="lg"
        class="w-full sm:w-auto"
        :loading="form.isSubmitting.value"
        >{{ organization ? 'Sačuvaj izmene' : 'Napravi profil' }}</UiButton
      >
    </UiForm>
  </div>
</template>
