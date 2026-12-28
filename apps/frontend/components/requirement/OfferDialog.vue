<script setup lang="ts">
import {
  CONSENT_DOCUMENTS,
  formatQuantity,
  LIMITS,
  type ProjectDetail,
  type PublicRequirement,
  unitName,
} from '@obnovimo/shared';
import type { OfferInput } from '@obnovimo/shared/schemas';

const props = defineProps<{ project: ProjectDetail; requirement: PublicRequirement }>();
const isOpen = defineModel<boolean>({ required: true });

const api = useApi();
const session = useSessionStore();
const isSent = ref(false);

const form = useForm<OfferInput>({
  initial: () => ({
    donorName: session.user?.displayName ?? '',
    phone: '',
    email: session.user?.email ?? '',
    quantity: null,
    description: '',
    availability: '',
    message: '',
    asOrganization: false,
    privacyConsent: false as true,
    trap: '',
  }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.offerSchema),
  submit: (values) => api.requirements.offer(props.requirement.id, values),
});

// Another need: what was offered doesn't apply any more, but the contact stays.
watch(
  () => props.requirement.id,
  () => {
    isSent.value = false;
    Object.assign(form.values, { quantity: null, description: '', message: '' });
  },
);

const isMaterial = computed(() => props.requirement.type === 'MATERIAL');
const remaining = computed(() => {
  const { remainingQuantity, unit } = props.requirement;
  return remainingQuantity === null || unit === null
    ? null
    : formatQuantity(remainingQuantity, unit);
});
const isTooMuch = computed(
  () =>
    props.requirement.remainingQuantity !== null &&
    (form.values.quantity ?? 0) > props.requirement.remainingQuantity,
);
</script>

<template>
  <UiDialog v-model="isOpen" :title="isSent ? 'Ponuda je poslata' : 'Mogu da pomognem'">
    <div v-if="isSent" class="space-y-4">
      <p role="status" class="text-lead">
        Hvala. Porodica je dobila Vašu ponudu za „{{ requirement.title }}” i javiće Vam se.
      </p>
      <p>
        Ponuda je samo poruka. Pomoć se računa tek kada stigne i kada porodica to potvrdi, pa
        potreba na sajtu do tada ostaje otvorena.
      </p>
      <p v-if="form.values.email">
        Na Vašu e-poštu stiže poruka sa linkom kojim možete da otkažete ponudu ako se predomislite.
      </p>
      <UiButton class="mt-4" @click="isOpen = false">U redu</UiButton>
    </div>

    <template v-else>
      <div class="border-rule rounded-surface border bg-white p-4">
        <p class="font-semibold">{{ requirement.title }}</p>
        <p v-if="remaining" class="text-ink-soft">Još je potrebno: {{ remaining }}</p>
      </div>
      <UiAlert v-if="requirement.arrangement === 'FULL'" class="mt-4">
        Porodica se već dogovorila sa nekim oko ovoga. Pogledajte da li im treba nešto drugo, ili
        ostavite ponudu za slučaj da dogovor propadne.
      </UiAlert>

      <div v-if="project.contact.hasPublicPhone" class="mt-7">
        <h3 class="text-h3">Najbrže je da pozovete</h3>
        <p class="text-ink-soft mt-1">
          {{ project.contact.displayName
          }}<template v-if="project.contact.preferredHours"
            >, {{ project.contact.preferredHours }}</template
          >
        </p>
        <ContactReveal :project="project" class="mt-4" />
        <h3 class="text-h3 border-rule mt-8 border-t pt-7">Ili ostavite ponudu</h3>
      </div>
      <h3 v-else class="text-h3 mt-7">Ostavite ponudu</h3>
      <p class="text-ink-soft mt-1">Nije potreban nalog. Porodica će Vam se javiti.</p>

      <UiForm :form="form" class="mt-6 space-y-6" @sent="isSent = true">
        <UiTrap v-model="form.values.trap" />
        <UiTextarea
          v-model="form.values.description"
          name="description"
          label="Šta možete da ponudite?"
          :hint="
            isMaterial
              ? 'Na primer: nekorišćeni beli PVC prozori, 120 × 140 cm'
              : 'Na primer: ugrađujem stolariju i imam svoj alat'
          "
          :rows="3"
          :maxlength="1000"
        />
        <div v-if="isMaterial && requirement.unit">
          <UiQuantity
            v-model="form.values.quantity"
            name="quantity"
            label="Koliko?"
            hint="I manja količina od potrebne mnogo znači."
            optional
            :suffix="unitName(form.values.quantity || 0, requirement.unit)"
          />
          <p v-if="isTooMuch" class="text-small mt-2" role="status">
            To je više nego što je još potrebno ({{ remaining }}). Dogovorite se sa porodicom pre
            isporuke.
          </p>
        </div>
        <UiInput
          v-model="form.values.availability"
          name="availability"
          label="Kada možete?"
          hint="Na primer: vikendom, ili od ponedeljka"
          optional
          :maxlength="200"
        />
        <UiInput
          v-model="form.values.donorName"
          name="donorName"
          label="Vaše ime ili naziv firme"
          autocomplete="name"
          :maxlength="LIMITS.organizationName.max"
        />
        <div class="grid gap-6 sm:grid-cols-2">
          <UiInput
            v-model="form.values.phone"
            name="phone"
            type="tel"
            label="Telefon"
            hint="Upišite telefon ili e-poštu."
            autocomplete="tel"
            optional
          />
          <UiInput
            v-model="form.values.email"
            name="email"
            type="email"
            label="E-pošta"
            hint="Samo ako želite da Vam se piše."
            autocomplete="email"
            optional
          />
        </div>
        <UiTextarea
          v-model="form.values.message"
          name="message"
          label="Poruka za porodicu"
          optional
          :rows="3"
          :maxlength="1000"
        />
        <UiCheckbox
          v-if="session.hasRole('ORGANIZATION')"
          v-model="form.values.asOrganization as boolean"
          name="asOrganization"
          label="Pomažem u ime svoje organizacije"
          hint="Ako je porodica potvrdi, pomoć će se pojaviti na stranici organizacije."
        />
        <UiCheckbox v-model="form.values.privacyConsent as boolean" name="privacyConsent" required>
          {{ CONSENT_DOCUMENTS.OFFER_CONTACT.text }}
          <NuxtLink to="/politika-privatnosti" target="_blank" class="link"
            >Politika privatnosti<span class="sr-only"> (otvara se u novoj kartici)</span></NuxtLink
          >
        </UiCheckbox>
        <UiCaptcha />
        <UiButton type="submit" size="lg" block :loading="form.isSubmitting.value">
          Pošalji ponudu porodici
        </UiButton>
      </UiForm>
    </template>
  </UiDialog>
</template>
