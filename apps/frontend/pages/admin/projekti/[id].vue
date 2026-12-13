<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue';
import {
  CONTACT_METHOD_LABELS,
  DAMAGE_TYPE_LABELS,
  formatDate,
  formatDateTime,
  formatPhone,
  MODERATION_ACTION_LABELS,
  SAFETY_ASSESSMENT_LABELS,
  USER_STATUS_LABELS,
} from '@obnovimo/shared';

/** Everything that an administrator needs in order to decide, on one page. */
definePageMeta({ key: (route) => `pregled-${String(route.params.id)}` });

const api = useApi();
const id = routeParam('id');
const { data, error, refresh } = await useAsyncData(`admin-project:${id}`, () =>
  api.admin.project(id),
);
if (error.value || !data.value) {
  throw toPageError(error.value ?? { statusCode: 404, message: 'Projekat ne postoji.' });
}
const project = computed(() => data.value!);

usePageSeo(() => ({
  title: project.value.title,
  description: 'Pregled projekta.',
  noindex: true,
}));

async function reload(): Promise<void> {
  await Promise.all([refresh(), refreshNuxtData('admin-overview')]);
}

const isRedacting = ref(false);
const isRemovingContact = ref(false);
async function removeContact(reason: string): Promise<void> {
  await api.admin.removeContact(id, reason);
  await reload();
}

const isPublic = computed(() =>
  ['PUBLISHED', 'IN_PROGRESS', 'COMPLETED'].includes(project.value.status),
);
const needsReview = computed(
  () => project.value.status === 'PENDING_REVIEW' || project.value.changedAfterReview,
);
const contact = computed(() => project.value.contact);
const texts = computed(() =>
  [
    { label: 'Šta se dogodilo i šta je oštećeno', text: project.value.description },
    { label: 'Oštećenja po delovima kuće', text: project.value.damageDescription },
    { label: 'Koja pomoć bi najviše značila', text: project.value.assistanceSummary },
    { label: 'Šta je do sada urađeno', text: project.value.completedWorkSummary },
  ].filter(({ text }) => Boolean(text)),
);
const PANEL = 'border-rule rounded-surface border bg-white p-5 sm:p-6';
const CHECKS = [
  'U tekstu nema adrese, telefona, e-pošte, broja računa ni imena dece.',
  'Na fotografijama nema lica dece, dokumenata, tablica ni kućnog broja.',
  'Razumljivo je šta je porodici potrebno i koliko.',
  'Nema traženja novca.',
];
</script>

<template>
  <div>
    <NuxtLink to="/admin/projekti" class="link inline-flex min-h-11 items-center gap-1.5">
      <ArrowLeft :size="20" aria-hidden="true" />
      Svi projekti
    </NuxtLink>

    <div class="mt-3 grid gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div class="min-w-0">
        <ProjectStateTag :status="project.status" :suspended="project.suspended" />
        <h1 class="text-h2 mt-3 font-extrabold" tabindex="-1">{{ project.title }}</h1>
        <p class="text-ink-soft mt-2">
          {{
            [project.location.settlement, project.approximateLocation].filter(Boolean).join(', ')
          }}. Započet {{ formatDate(project.createdAt) }}
          <template v-if="project.submittedAt"
            >Poslat na pregled {{ formatDate(project.submittedAt) }}</template
          >
        </p>
        <p v-if="isPublic" class="mt-2">
          <NuxtLink
            :to="`/projekti/${project.slug}`"
            class="link inline-flex min-h-11 items-center font-semibold"
            >Javna stranica projekta</NuxtLink
          >
        </p>
      </div>

      <aside
        aria-label="Odluka"
        class="border-rule rounded-surface border bg-white p-5 xl:sticky xl:top-6 xl:row-span-2 xl:self-start"
      >
        <h2 class="text-h3 mb-4">Odluka</h2>
        <AdminDecision :project="project" @changed="reload" />

        <template v-if="needsReview">
          <h3 class="text-h4 mt-8">Šta treba proveriti</h3>
          <ul class="text-small mt-2 list-disc space-y-1.5 pl-5">
            <li v-for="check in CHECKS" :key="check">{{ check }}</li>
          </ul>
        </template>

        <h3 class="text-h4 mt-8">Vlasnik naloga</h3>
        <p class="mt-1">{{ project.owner.displayName }}</p>
        <p class="break-long">
          <a :href="`mailto:${project.owner.email}`" class="link">{{ project.owner.email }}</a>
        </p>
        <p class="text-small text-ink-soft mt-1">
          {{ project.owner.emailVerified ? 'E-pošta je potvrđena.' : 'E-pošta nije potvrđena.' }}
          <template v-if="project.owner.status !== 'ACTIVE'"
            >Nalog: {{ USER_STATUS_LABELS[project.owner.status] }}.</template
          >
        </p>
      </aside>

      <div class="min-w-0 space-y-9">
        <section
          v-if="project.reports.length > 0"
          aria-labelledby="reports-title"
          class="border-danger rounded-surface border bg-danger-soft p-5 sm:p-6"
        >
          <h2 id="reports-title" class="text-h3 mb-4">Prijave posetilaca</h2>
          <ul class="space-y-4">
            <AdminReportItem
              v-for="report in project.reports"
              :key="report.id"
              :report="report"
              without-subject
              @changed="reload"
            />
          </ul>
        </section>

        <section aria-labelledby="text-title" :class="PANEL">
          <h2 id="text-title" class="text-h3">Opis</h2>
          <dl class="mt-4 space-y-5">
            <div v-for="{ label, text } in texts" :key="label">
              <dt class="font-semibold">{{ label }}</dt>
              <dd class="user-text mt-1 max-w-(--container-text)">{{ text }}</dd>
            </div>
            <div>
              <dt class="font-semibold">Uzrok štete</dt>
              <dd>
                {{ project.damageTypes.map((type) => DAMAGE_TYPE_LABELS[type]).join(', ') || '–' }}
              </dd>
            </div>
            <div>
              <dt class="font-semibold">Stručna procena kuće, kako navodi porodica</dt>
              <dd>{{ SAFETY_ASSESSMENT_LABELS[project.safetyAssessmentStatus] }}</dd>
            </div>
          </dl>
          <button type="button" class="link mt-3 min-h-11" @click="isRedacting = true">
            Ukloni privatne podatke iz teksta
          </button>
        </section>

        <section aria-labelledby="contact-title" :class="PANEL">
          <h2 id="contact-title" class="text-h3">Javni kontakt</h2>
          <p class="mt-3 font-semibold">{{ contact.displayName }}</p>
          <p v-if="contact.preferredHours">{{ contact.preferredHours }}</p>
          <template v-if="contact.isPublic && contact.phone">
            <p class="figures">
              {{ formatPhone(contact.phone) }}
              <span class="text-ink-soft"
                >({{
                  contact.preferredMethods
                    .map((method) => CONTACT_METHOD_LABELS[method])
                    .join(', ')
                }})</span
              >
            </p>
            <p v-if="contact.consentedAt" class="text-small text-ink-soft">
              Saglasnost za javni broj data {{ formatDate(contact.consentedAt) }}
            </p>
            <button type="button" class="link mt-1 min-h-11" @click="isRemovingContact = true">
              Ukloni broj sa sajta
            </button>
          </template>
          <p v-else class="text-ink-soft">Broj telefona nije javan.</p>
        </section>

        <section aria-labelledby="photos-title">
          <h2 id="photos-title" class="text-h3 mb-5">Fotografije ({{ project.images.length }})</h2>
          <AdminPhotos :project="project" @changed="reload" />
        </section>

        <section aria-labelledby="needs-title">
          <h2 id="needs-title" class="text-h3 mb-5">Potrebe ({{ project.requirements.length }})</h2>
          <AdminNeeds :project="project" @changed="reload" />
        </section>

        <section aria-labelledby="damage-title" :class="PANEL">
          <h2 id="damage-title" class="text-h3 mb-3">Nezavisna provera štete</h2>
          <AdminDamage :project="project" @changed="reload" />
        </section>

        <section v-if="project.publishedAt" aria-labelledby="updates-title">
          <h2 id="updates-title" class="text-h3 mb-5">Novosti porodice</h2>
          <AdminUpdates :project="project" @changed="reload" />
        </section>

        <section aria-labelledby="history-title">
          <h2 id="history-title" class="text-h3">Istorija odluka</h2>
          <p v-if="project.moderation.length === 0" class="text-ink-soft mt-2">
            Još nije doneta nijedna odluka.
          </p>
          <ol v-else class="mt-5 space-y-3">
            <li
              v-for="entry in project.moderation"
              :key="entry.id"
              class="border-rule rounded-surface border bg-white p-5"
            >
              <p class="text-small text-ink-soft">
                {{ formatDateTime(entry.createdAt) }} · {{ entry.moderator }}
              </p>
              <p class="font-semibold">{{ MODERATION_ACTION_LABELS[entry.action] }}</p>
              <p v-if="entry.reason" class="user-text">{{ entry.reason }}</p>
              <p v-if="entry.internalNote" class="user-text text-ink-soft mt-1">
                Interno: {{ entry.internalNote }}
              </p>
            </li>
          </ol>
        </section>
      </div>
    </div>

    <AdminRedaction
      v-if="isRedacting"
      :project="project"
      @changed="reload"
      @close="isRedacting = false"
    />
    <UiReason
      v-if="isRemovingContact"
      title="Ukloniti broj telefona sa sajta?"
      label="Razlog"
      hint="Porodica će ga dobiti e-poštom."
      confirm-label="Ukloni broj"
      danger
      :action="removeContact"
      done="Broj telefona više nije javan. Porodica je obaveštena."
      @close="isRemovingContact = false"
    >
      <p>
        Broj se briše sa javne stranice. Samo porodica može ponovo da ga objavi, uz novu saglasnost.
      </p>
    </UiReason>
  </div>
</template>
