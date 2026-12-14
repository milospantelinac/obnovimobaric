<script setup lang="ts">
import {
  CONSENT_DOCUMENTS,
  CONTACT_METHOD_LABELS,
  CONTACT_METHODS,
  formatPhone,
  HELP_GROUP_LABELS,
  HELP_GROUPS,
  LIMITS,
  type OwnProvider,
  PROVIDER_KIND_LABELS,
  PROVIDER_KINDS,
} from '@obnovimo/shared';
import type { ProviderInput } from '@obnovimo/shared/schemas';
import { toApiError } from '~/services/http';

/** What somebody offers to families that call by themselves. */
const api = useApi();
const notice = useNotice();
const session = useSessionStore();
const { isRunning, run } = useAction();

usePageSeo(() => ({
  title: 'Moja javna ponuda',
  description: 'Ponuda materijala, rada ili prevoza.',
  noindex: true,
}));

const { data: provider, error } = await useAsyncData('my-provider', () =>
  api.providers.mine().catch((cause: unknown) => {
    // Nothing yet. That is the beginning, not a failure.
    if (toApiError(cause).statusCode === 404) return null;
    throw cause;
  }),
);
if (error.value) throw toPageError(error.value);

const toValues = (source: OwnProvider | null): ProviderInput => ({
  kind: source?.kind ?? (session.hasRole('ORGANIZATION') ? 'COMPANY' : 'PERSON'),
  name: source?.name ?? '',
  assistanceTypes: [...(source?.assistanceTypes ?? [])],
  description: source?.description ?? '',
  area: source?.area ?? '',
  phone: source ? formatPhone(source.phone) : '',
  contactHours: source?.contactHours ?? '',
  contactMethods: [...(source?.contactMethods ?? (['PHONE_CALL'] as const))],
  publicConsent: (source !== null) as true,
});
const form = useForm<ProviderInput>({
  initial: () => toValues(provider.value ?? null),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.providerSchema),
  submit: async (values) => {
    provider.value = await api.providers.save(values);
  },
});
useUnsavedChanges(() => form.isDirty.value);

const kinds = PROVIDER_KINDS.map((value) => ({ value, label: PROVIDER_KIND_LABELS[value] }));
const groups = HELP_GROUPS.map((value) => ({ value, label: HELP_GROUP_LABELS[value] }));
const methods = CONTACT_METHODS.map((value) => ({ value, label: CONTACT_METHOD_LABELS[value] }));

async function onSaved(): Promise<void> {
  notice.success(
    provider.value?.status === 'PUBLISHED'
      ? 'Izmene su sačuvane.'
      : 'Ponuda je sačuvana. Pregledaćemo je pre nego što se pojavi na spisku.',
  );
  // The first offer gives the account its new role.
  await session.load().catch(() => undefined);
}
function setActive(isActive: boolean): Promise<boolean> {
  return run(
    async () => {
      provider.value = await api.providers.setActive(isActive);
    },
    isActive ? 'Ponuda je ponovo uključena.' : 'Ponuda i broj telefona se više ne prikazuju.',
  );
}
const isDeleting = ref(false);
async function remove(): Promise<void> {
  const isDone = await run(
    () => api.providers.remove(),
    'Ponuda i broj telefona su obrisani sa sajta.',
  );
  if (!isDone) return;
  isDeleting.value = false;
  provider.value = null;
  form.reset();
}
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Moja javna ponuda</h1>
    <p class="text-lead text-ink-soft mt-3 max-w-(--container-text)">
      Porodice koje nemaju projekat na sajtu na spisku
      <NuxtLink to="/ko-nudi-pomoc" class="link">ko nudi pomoć</NuxtLink> traže nekoga koga mogu da
      pozovu. Napišite šta možete da ponudite.
    </p>

    <div v-if="provider" class="mt-6 max-w-(--container-form)">
      <UiAlert v-if="provider.status === 'PENDING_REVIEW'" tone="info" title="Ponuda čeka pregled">
        <p>Pojaviće se na spisku kada je pregledamo. Možda ćemo Vas pre toga pozvati.</p>
      </UiAlert>
      <UiAlert v-else-if="provider.status === 'HIDDEN'" tone="warning" title="Ponuda nije javna">
        <p class="user-text">{{ provider.reviewNote }}</p>
        <p>Kada je ispravite i sačuvate, ponovo ćemo je pregledati.</p>
      </UiAlert>
      <UiAlert v-else-if="provider.isActive" tone="success" title="Ponuda je na javnom spisku">
        <p>Posle izmene teksta ili telefona čeka novi pregled.</p>
      </UiAlert>
      <UiAlert v-if="!provider.isActive" tone="warning" title="Ponuda je na pauzi" class="mt-4">
        <p>Dok je ne uključite, niko ne vidi ni ponudu ni broj telefona.</p>
      </UiAlert>
      <div class="mt-3 flex flex-wrap gap-x-6">
        <button
          type="button"
          class="link min-h-11"
          :disabled="isRunning"
          @click="setActive(!provider.isActive)"
        >
          {{ provider.isActive ? 'Pauziraj ponudu' : 'Ponovo uključi ponudu' }}
        </button>
        <button type="button" class="link min-h-11" @click="isDeleting = true">
          Obriši ponudu
        </button>
      </div>
    </div>

    <UiForm :form="form" class="mt-8 max-w-(--container-form) space-y-7" @sent="onSaved">
      <UiChoices
        v-model="form.values.kind"
        name="kind"
        legend="Ko nudi pomoć?"
        :options="kinds"
        columns
      />
      <UiInput
        v-model="form.values.name"
        name="name"
        :label="form.values.kind === 'COMPANY' ? 'Naziv firme' : 'Ime koje će ljudi videti'"
        :hint="
          form.values.kind === 'COMPANY' ? undefined : 'Može i samo ime, na primer „Majstor Petar”.'
        "
        :autocomplete="form.values.kind === 'COMPANY' ? 'organization' : 'name'"
        :maxlength="LIMITS.organizationName.max"
      />
      <UiChoices
        v-model="form.values.assistanceTypes"
        name="assistanceTypes"
        legend="Šta nudite?"
        :options="groups"
        columns
      />
      <UiTextarea
        v-model="form.values.description"
        name="description"
        label="Opišite ponudu"
        hint="Koji materijal i koliko, koje poslove radite, kakvo vozilo imate, kada ste slobodni."
        :rows="5"
        :maxlength="LIMITS.providerDescription.max"
      />
      <UiInput
        v-model="form.values.area"
        name="area"
        label="Gde ste ili dokle možete da dođete?"
        hint="Na primer: Obrenovac i okolina. Ne pišite tačnu adresu."
        :maxlength="80"
      />
      <UiInput
        v-model="form.values.phone"
        name="phone"
        type="tel"
        label="Broj telefona"
        hint="Biće javan, da bi porodice mogle da Vas pozovu."
        autocomplete="tel"
      />
      <UiInput
        v-model="form.values.contactHours"
        name="contactHours"
        label="Kada Vam odgovara da Vas zovu?"
        hint="Na primer: radnim danima posle 17 časova."
        optional
        :maxlength="80"
      />
      <UiChoices
        v-model="form.values.contactMethods"
        name="contactMethods"
        legend="Kako mogu da Vam se jave?"
        :options="methods"
        columns
      />
      <div class="border-ink rounded-surface border-2 bg-white p-5">
        <UiCheckbox
          v-model="form.values.publicConsent as boolean"
          name="publicConsent"
          :label="CONSENT_DOCUMENTS.PUBLIC_PROVIDER.text"
          required
        />
      </div>
      <UiCaptcha />
      <UiButton
        type="submit"
        size="lg"
        class="w-full sm:w-auto"
        :loading="form.isSubmitting.value"
        >{{ provider ? 'Sačuvaj izmene' : 'Pošalji na pregled' }}</UiButton
      >
    </UiForm>

    <UiConfirm
      v-model="isDeleting"
      title="Obrisati ponudu?"
      confirm-label="Obriši ponudu"
      danger
      :running="isRunning"
      @confirm="remove"
    >
      <p>
        Ponuda i broj telefona odmah nestaju sa sajta, a saglasnost za javni prikaz se povlači.
        Nalog ostaje.
      </p>
    </UiConfirm>
  </div>
</template>
