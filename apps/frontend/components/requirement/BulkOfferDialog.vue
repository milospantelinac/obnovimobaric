<script setup lang="ts">
import {
  type BulkOfferResult,
  CONSENT_DOCUMENTS,
  LIMITS,
  pluralize,
  PLURALS,
  unitName,
} from '@obnovimo/shared';
import type { BulkOfferInput } from '@obnovimo/shared/schemas';

/** One offer for everything that a company has chosen. Every family gets its own part of it. */
const props = defineProps<{ needs: CompanyNeed[] }>();
const emit = defineEmits<{ sent: []; close: [] }>();

const api = useApi();
const session = useSessionStore();
const isOpen = ref(true);
watch(isOpen, () => emit('close'));

// The page forgets the choice after sending, and the dialog still shows what was sent.
const needs = [...props.needs];
const result = shallowRef<BulkOfferResult | null>(null);

const form = useForm<BulkOfferInput>({
  initial: () => ({
    items: needs.map((need) => ({ requirementId: need.id, quantity: missingQuantity(need) })),
    donorName: session.user?.displayName ?? '',
    phone: '',
    email: session.user?.email ?? '',
    description: '',
    availability: '',
    asOrganization: false,
    privacyConsent: false as true,
    trap: '',
  }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.bulkOfferSchema),
  submit: async (values) => {
    result.value = await api.offers.createMany(values);
    // Not from the form: it's gone as soon as there is a result, and couldn't say it any more.
    emit('sent');
  },
});
</script>

<template>
  <UiDialog
    v-model="isOpen"
    :title="result ? 'Ponuda je poslata' : 'Šta možete da obezbedite?'"
    :dirty="!result && form.isDirty.value"
  >
    <div v-if="result" class="space-y-4">
      <p role="status" class="text-lead">
        Hvala Vam. Poslali smo {{ pluralize(result.sent, ['ponudu', 'ponude', 'ponuda']) }} za
        {{ pluralize(result.projectCount, ['kuću', 'kuće', 'kuća']) }}. Porodice će Vam se javiti.
      </p>
      <div v-if="result.skipped.length > 0">
        <p>Ovo nismo poslali, jer je u međuvremenu obezbeđeno ili ste već ponudili:</p>
        <ul class="mt-2 list-disc pl-5">
          <li v-for="(title, index) in result.skipped" :key="index">{{ title }}</li>
        </ul>
      </div>
      <p>
        Potvrda stiže na Vašu e-poštu. Ponude možete da pratite i otkažete na stranici
        <NuxtLink to="/nalog/ponude" class="link">Moje ponude</NuxtLink>.
      </p>
      <UiButton @click="isOpen = false">U redu</UiButton>
    </div>

    <UiForm v-else :form="form" class="space-y-6">
      <UiTrap v-model="form.values.trap" />
      <fieldset>
        <legend class="text-h4 font-bold">
          {{ pluralize(needs.length, PLURALS.material) }}
        </legend>
        <p class="text-ink-soft mt-1">Upisali smo sve što nedostaje. Smanjite ako imate manje.</p>
        <ul class="border-ink mt-3 border-t-2">
          <li v-for="(need, index) in needs" :key="need.id" class="border-rule border-b py-4">
            <UiQuantity
              v-if="need.unit"
              v-model="form.values.items[index]!.quantity"
              :name="`items.${index}.quantity`"
              :label="need.title"
              :hint="need.place"
              :suffix="unitName(form.values.items[index]!.quantity || 0, need.unit)"
            />
            <template v-else>
              <p class="font-semibold">{{ need.title }}</p>
              <p class="text-small text-ink-soft">{{ need.place }}</p>
            </template>
          </li>
        </ul>
      </fieldset>
      <UiTextarea
        v-model="form.values.description"
        name="description"
        label="Poruka za porodice"
        hint="Na primer: poklanjamo nove prozore i ugrađujemo ih. Prvo dolazimo da uzmemo mere."
        :rows="3"
        :maxlength="1000"
      />
      <UiInput
        v-model="form.values.availability"
        name="availability"
        label="Kada možete?"
        hint="Na primer: od 15. januara"
        optional
        :maxlength="200"
      />
      <UiInput
        v-model="form.values.donorName"
        name="donorName"
        label="Naziv firme ili Vaše ime"
        autocomplete="organization"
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
          autocomplete="email"
          optional
        />
      </div>
      <UiCheckbox
        v-if="session.hasRole('ORGANIZATION')"
        v-model="form.values.asOrganization as boolean"
        name="asOrganization"
        label="Pomažemo u ime svoje organizacije"
        hint="Ako porodica potvrdi pomoć, ona će se pojaviti na stranici organizacije."
      />
      <UiCheckbox v-model="form.values.privacyConsent as boolean" name="privacyConsent" required>
        {{ CONSENT_DOCUMENTS.OFFER_CONTACT.text }}
        <NuxtLink to="/politika-privatnosti" target="_blank" class="link"
          >Politika privatnosti<span class="sr-only"> (otvara se u novoj kartici)</span></NuxtLink
        >
      </UiCheckbox>
      <UiCaptcha />
      <UiButton type="submit" size="lg" block :loading="form.isSubmitting.value">
        Pošalji ponudu
      </UiButton>
    </UiForm>
  </UiDialog>
</template>
