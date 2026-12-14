<script setup lang="ts">
import {
  CONSENT_DOCUMENTS,
  CONTACT_METHOD_LABELS,
  DAMAGE_TYPE_LABELS,
  formatPhone,
  SAFETY_ASSESSMENT_LABELS,
} from '@obnovimo/shared';

const api = useApi();
const notice = useNotice();
const session = useSessionStore();
const { project, reload } = useManagedProject();
const { isRunning, run } = useAction();
const { data: profile } = await useAsyncData('profile', () => api.users.me().catch(() => null));

const missing = computed(() =>
  project.value.submissionIssues.filter(({ step }) => step !== 'account'),
);
const needsVerification = computed(() =>
  project.value.submissionIssues.some(({ step }) => step === 'account'),
);
const reason = computed(() => {
  if (project.value.status === 'DRAFT') return null;
  return (
    project.value.moderation.find(({ action }) =>
      ['CHANGES_REQUESTED', 'SUSPENDED'].includes(action),
    )?.reason ?? null
  );
});

const needs = computed(() =>
  project.value.requirements.filter(({ status }) => status !== 'CANCELLED'),
);
const materials = computed(() => needs.value.filter(({ type }) => type === 'MATERIAL'));
const services = computed(() => needs.value.filter(({ type }) => type === 'SERVICE'));
const contact = computed(() => project.value.contact);
const methods = computed(() =>
  contact.value.preferredMethods.map((method) => CONTACT_METHOD_LABELS[method]).join(', '),
);
const damage = computed(() =>
  project.value.damageTypes.map((type) => DAMAGE_TYPE_LABELS[type]).join(', '),
);

const form = useForm({
  initial: () => ({
    publicationConsent: false,
    showcaseConsent: project.value.showcaseConsent,
  }),
  submit: async (consents) => {
    project.value = await api.projects.transition(project.value.id, {
      action: 'SUBMIT',
      ...consents,
    });
  },
});

async function onSent(): Promise<void> {
  await navigateTo(`/nalog/projekti/${project.value.id}`);
  notice.success('Prijava je poslata. Javićemo Vam se e-poštom čim je pregledamo.');
}

/** The message is usually opened in another application, so this page looks again when it is back. */
async function checkAddress(): Promise<void> {
  await session.load();
  await reload();
}
function onReturn(): void {
  if (document.visibilityState === 'visible' && needsVerification.value) {
    void checkAddress().catch(() => undefined);
  }
}
onMounted(() => document.addEventListener('visibilitychange', onReturn));
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onReturn));

async function confirmAddress(): Promise<void> {
  const isChecked = await run(checkAddress);
  if (isChecked && needsVerification.value) {
    notice.failure('Adresa još nije potvrđena. Otvorite link iz poruke koju smo Vam poslali.');
  }
}
</script>

<template>
  <WizardFrame step="pregled" title="Proverite i pošaljite">
    <template #intro>Pogledajte šta će biti javno. Sve možete da izmenite i kasnije.</template>

    <div class="space-y-10">
      <UiAlert v-if="reason" tone="warning" title="Administrator je zamolio za izmenu">
        <p class="user-text">{{ reason }}</p>
      </UiAlert>

      <UiAlert v-if="missing.length > 0" tone="error" title="Još nedostaje">
        <ul class="mt-1 space-y-1">
          <li v-for="issue in missing" :key="issue.message">
            <NuxtLink
              :to="`/prijavi-stetu/${project.id}/${ISSUE_STEPS[issue.step]}`"
              class="link"
              >{{ issue.message }}</NuxtLink
            >
          </li>
        </ul>
      </UiAlert>

      <section aria-labelledby="public-title">
        <h2 id="public-title" class="text-h2">Ovo će svi moći da vide</h2>
        <div class="border-ink mt-5 border-t-2">
          <ReviewPart title="Kontakt" step="kontakt">
            <p>{{ contact.displayName }}</p>
            <p v-if="contact.isPublic && contact.phone" class="figures">
              {{ formatPhone(contact.phone) }}
              <span class="text-ink-soft">({{ methods }})</span>
            </p>
            <p v-else class="text-ink-soft">
              Broj telefona neće biti prikazan. Ljudi će Vam slati ponude preko sajta.
            </p>
            <p v-if="contact.preferredHours" class="text-ink-soft">{{ contact.preferredHours }}</p>
          </ReviewPart>

          <ReviewPart title="Šteta" step="steta">
            <p class="font-display text-h3 font-bold">{{ project.title }}</p>
            <p class="text-ink-soft">
              {{
                [project.location.settlement, project.approximateLocation]
                  .filter(Boolean)
                  .join(', ')
              }}<template v-if="damage">. {{ damage }}</template>
            </p>
            <p v-if="project.description" class="user-text mt-2">{{ project.description }}</p>
            <p v-if="project.damageDescription" class="user-text mt-2">
              {{ project.damageDescription }}
            </p>
            <p v-if="project.assistanceSummary" class="user-text mt-2">
              {{ project.assistanceSummary }}
            </p>
            <p v-if="project.completedWorkSummary" class="user-text mt-2">
              {{ project.completedWorkSummary }}
            </p>
            <p class="text-ink-soft mt-2">
              Stručna procena: {{ SAFETY_ASSESSMENT_LABELS[project.safetyAssessmentStatus] }}
            </p>
          </ReviewPart>

          <ReviewPart title="Fotografije" step="fotografije">
            <ul v-if="project.images.length > 0" class="mt-1 flex flex-wrap gap-2">
              <li v-for="image in project.images" :key="image.id">
                <PrivatePhoto :image="image" class="bg-sage h-20 w-28 object-cover" />
              </li>
            </ul>
            <p v-else class="text-ink-soft">Nema fotografija. Možete da ih dodate i kasnije.</p>
          </ReviewPart>

          <ReviewPart title="Materijal" step="materijal">
            <ReviewNeeds v-if="materials.length > 0" :needs="materials" />
            <p v-else class="text-ink-soft">Niste dodali materijal.</p>
          </ReviewPart>

          <ReviewPart title="Usluge" step="usluge">
            <ReviewNeeds v-if="services.length > 0" :needs="services" />
            <p v-else class="text-ink-soft">Niste dodali usluge.</p>
          </ReviewPart>
        </div>
      </section>

      <section aria-labelledby="private-title">
        <h2 id="private-title" class="text-h2">Ovo nije javno</h2>
        <ul class="mt-3 list-disc space-y-1 pl-5">
          <li>
            E-pošta: <span class="break-long">{{ session.user?.email }}</span>
          </li>
          <li>Ime na nalogu: {{ session.user?.displayName }}</li>
          <li v-if="profile?.phone && !contact.isPublic">
            Telefon: {{ formatPhone(profile.phone) }}
          </li>
        </ul>
      </section>

      <UiAlert v-if="needsVerification" tone="warning" title="Prvo potvrdite adresu e-pošte">
        <p>
          Poslali smo poruku na <strong class="break-long">{{ session.user?.email }}</strong>.
          Otvorite link iz nje, pa se vratite ovde.
        </p>
        <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <UiButton variant="secondary" :loading="isRunning" @click="confirmAddress"
            >Potvrđeno je, proveri</UiButton
          >
          <button
            type="button"
            class="link min-h-11"
            :disabled="isRunning"
            @click="run(() => api.auth.resendVerification(), 'Poslali smo novu poruku.')"
          >
            Pošalji poruku ponovo
          </button>
          <NuxtLink to="/nalog/podesavanja#e-posta" class="link flex min-h-11 items-center"
            >Adresa nije tačna</NuxtLink
          >
        </div>
      </UiAlert>

      <UiForm
        v-if="missing.length === 0 && !needsVerification"
        :form="form"
        class="space-y-6"
        @sent="onSent"
      >
        <UiCheckbox
          v-model="form.values.publicationConsent"
          name="publicationConsent"
          :label="CONSENT_DOCUMENTS.PUBLIC_PROJECT.text"
          required
        />
        <UiCheckbox
          v-model="form.values.showcaseConsent"
          name="showcaseConsent"
          :label="CONSENT_DOCUMENTS.COMPLETED_SHOWCASE.text"
          hint="Nije obavezno. O ovome možete da odlučite i kasnije."
        />
        <p class="text-ink-soft">
          Prijavu pregleda administrator. Proverava da li je razumljiva i da li se u njoj ne vidi
          nešto privatno. To nije procena bezbednosti kuće.
        </p>
        <UiCaptcha />
        <UiButton
          type="submit"
          size="lg"
          class="w-full sm:w-auto"
          :loading="form.isSubmitting.value"
          >Pošalji prijavu na pregled</UiButton
        >
      </UiForm>
    </div>
  </WizardFrame>
</template>
