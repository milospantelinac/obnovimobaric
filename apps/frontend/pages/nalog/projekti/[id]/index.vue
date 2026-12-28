<script setup lang="ts">
import {
  formatDate,
  MODERATION_ACTION_LABELS,
  pluralForm,
  pluralize,
  PLURALS,
  PROJECT_STATUS_HINTS,
} from '@obnovimo/shared';

const { project } = useManagedProject();
const { public: publicConfig } = useRuntimeConfig();

usePageSeo(() => ({ title: project.value.title, description: 'Pregled projekta.', noindex: true }));

const base = computed(() => `/nalog/projekti/${project.value.id}`);
const isPublic = computed(
  () =>
    ['PUBLISHED', 'IN_PROGRESS'].includes(project.value.status) ||
    (project.value.status === 'COMPLETED' && project.value.showcaseConsent),
);
const canSubmit = computed(() => project.value.availableActions.includes('SUBMIT'));
const lines = computed(() => progressLines(project.value.progress));
const hasMissing = computed(() =>
  project.value.requirements.some(({ status }) => ['OPEN', 'PARTIALLY_FULFILLED'].includes(status)),
);
const publicUrl = computed(() => `${publicConfig.siteUrl}/projekti/${project.value.slug}`);

/** The last answer of an administrator, while it still has to be dealt with. */
const reason = computed(() => {
  if (!project.value.suspended && !['CHANGES_REQUESTED', 'REJECTED'].includes(project.value.status))
    return null;
  return (
    project.value.moderation.find(({ action }) =>
      ['CHANGES_REQUESTED', 'REJECTED', 'SUSPENDED'].includes(action),
    )?.reason ?? null
  );
});
const history = computed(() => project.value.moderation);
const hint = computed(() =>
  project.value.suspended
    ? 'Administrator je uklonio projekat sa sajta. Ispravite ono što piše ispod i ponovo ga pošaljite na pregled.'
    : PROJECT_STATUS_HINTS[project.value.status],
);
</script>

<template>
  <div class="space-y-12">
    <section>
      <ProjectStateTag :status="project.status" :suspended="project.suspended" />
      <h1 class="text-h1 mt-3 font-extrabold" tabindex="-1">{{ project.title }}</h1>
      <p class="text-lead text-ink-soft mt-3 max-w-(--container-text)">{{ hint }}</p>

      <UiAlert v-if="reason" tone="warning" title="Poruka administratora" class="mt-5">
        <p class="user-text">{{ reason }}</p>
      </UiAlert>

      <div class="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <UiButton v-if="canSubmit" size="lg" :to="`/prijavi-stetu/${project.id}`">
          {{ project.status === 'DRAFT' ? 'Nastavi prijavu' : 'Ispravi i pošalji ponovo' }}
        </UiButton>
        <template v-if="isPublic">
          <UiButton :to="`/projekti/${project.slug}`" variant="secondary"
            >Pogledaj kako ga drugi vide</UiButton
          >
          <UiCopy :text="publicUrl" label="Kopiraj link za deljenje" />
        </template>
      </div>
    </section>

    <section v-if="project.openOffers > 0" aria-labelledby="offers-title">
      <div class="border-amber bg-amber-soft rounded-surface border p-5">
        <h2 id="offers-title" class="text-h3">
          {{ pluralize(project.openOffers, PLURALS.offer) }}
          {{ pluralForm(project.openOffers, ['čeka', 'čekaju', 'čeka']) }} Vaš odgovor
        </h2>
        <p class="mt-1">Ljudi su se javili da pomognu. Pozovite ih i dogovorite se direktno.</p>
        <UiButton :to="`${base}/ponude`" class="mt-4">Pogledaj ponude</UiButton>
      </div>
    </section>

    <section v-if="project.publishedAt && lines.length > 0" aria-labelledby="progress-title">
      <h2 id="progress-title" class="text-h3">Dokle je stigla obnova</h2>
      <NeedsProgress :progress="project.progress" class="mt-4 grid gap-6 sm:grid-cols-2" />
      <p class="mt-4">
        Kada nešto stigne ili se oko nečega dogovorite, označite to. Tako drugi znaju šta još
        nedostaje.
      </p>
      <UiButton v-if="hasMissing" :to="`${base}/stiglo`" variant="secondary" class="mt-4"
        >Označi šta je stiglo</UiButton
      >
    </section>

    <section aria-labelledby="parts-title" class="lg:hidden">
      <h2 id="parts-title" class="text-h3 mb-4">Delovi projekta</h2>
      <ProjectNav rows />
    </section>

    <ProjectActions />

    <section v-if="history.length > 0" aria-labelledby="history-title">
      <details class="border-rule border-y">
        <summary class="link flex min-h-14 items-center font-semibold">
          <h2 id="history-title" class="text-body font-semibold">Istorija pregleda</h2>
        </summary>
        <ul class="space-y-3 pb-5">
          <li v-for="entry in history" :key="entry.id">
            <span class="text-ink-soft">{{ formatDate(entry.createdAt) }}</span>
            {{ MODERATION_ACTION_LABELS[entry.action]
            }}<template v-if="entry.reason">: {{ entry.reason }}</template>
          </li>
        </ul>
      </details>
    </section>
  </div>
</template>
