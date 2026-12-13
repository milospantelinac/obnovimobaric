<script setup lang="ts">
import { CalendarDays, Hammer, MapPin, Package } from '@lucide/vue';
import {
  DAMAGE_TYPE_LABELS,
  formatDate,
  formatRelativeDay,
  pluralize,
  PLURALS,
  type PublicImage,
  type PublicRequirement,
  truncate,
} from '@obnovimo/shared';

const api = useApi();
const slug = routeParam('slug');
const { initiative } = useAppConfig();
const { siteUrl } = useRuntimeConfig().public;

const { data, error } = await useAsyncData(`project:${slug}`, () => api.projects.get(slug));
if (error.value) throw toPageError(error.value);
const project = computed(() => data.value!);

const location = computed(() =>
  [project.value.location.settlement, project.value.location.area].filter(Boolean).join(', '),
);
const isCompleted = computed(() => project.value.status === 'COMPLETED');

const groups = computed(() => {
  // What is still needed comes first. Within that the API has already put urgent needs on top.
  const order = (requirement: PublicRequirement): number =>
    ({ OPEN: 0, PARTIALLY_FULFILLED: 0, FULFILLED: 1, CANCELLED: 2 })[requirement.status];
  const ofType = (type: PublicRequirement['type']) =>
    project.value.requirements
      .filter((requirement) => requirement.type === type)
      .sort((a, b) => order(a) - order(b));
  return [
    {
      id: 'materijal',
      title: 'Materijal',
      icon: Package,
      count: PLURALS.material,
      items: ofType('MATERIAL'),
    },
    {
      id: 'radovi',
      title: 'Radovi i usluge',
      icon: Hammer,
      count: PLURALS.service,
      items: ofType('SERVICE'),
    },
  ].filter((group) => group.items.length > 0);
});

const story = computed(() =>
  [
    { title: 'Šta se dogodilo', text: project.value.description },
    { title: 'Šta je oštećeno', text: project.value.damageDescription },
    { title: 'Koja pomoć je potrebna', text: project.value.assistanceSummary },
    { title: 'Šta je već urađeno', text: project.value.completedWorkSummary },
  ].filter((part): part is { title: string; text: string } => Boolean(part.text)),
);

const imagesOf = (id: string): PublicImage[] =>
  project.value.images.filter((image) => image.requirementId === id);

const selected = ref<PublicRequirement | null>(null);
const isOffering = ref(false);
function offer(requirement: PublicRequirement): void {
  selected.value = requirement;
  isOffering.value = true;
}

const pageUrl = computed(() => `${siteUrl}/projekti/${project.value.slug}`);
const description = computed(() => {
  const needs = project.value.requirements
    .filter(({ status }) => status === 'OPEN' || status === 'PARTIALLY_FULFILLED')
    .slice(0, 3)
    .map((requirement) => {
      const quantity = remainingText(requirement);
      return quantity
        ? `${lowerFirst(requirement.title)} (${quantity})`
        : lowerFirst(requirement.title);
    });
  if (isCompleted.value || needs.length === 0) {
    return `Pogledajte kako je obnovljen ovaj dom u ${initiative.place.locative} i ko je pomogao.`;
  }
  return truncate(
    `Pogledajte koji materijal i majstorske usluge su potrebni za obnovu ove kuće: ${joinWords(needs)}.`,
    200,
  );
});

usePageSeo(() => ({
  title: project.value.title,
  description: description.value,
  type: 'article',
  ...(project.value.cover && {
    image: imageUrl(project.value.cover.id, 'share'),
    imageAlt: project.value.cover.alt,
  }),
}));
useStructuredData(() => ({
  '@type': 'WebPage',
  name: project.value.title,
  description: description.value,
  url: pageUrl.value,
  inLanguage: 'sr-Latn-RS',
  datePublished: project.value.publishedAt,
  dateModified: project.value.lastActivityAt,
}));
</script>

<template>
  <article class="shell pt-6 lg:pt-8">
    <UiBreadcrumbs
      :items="[{ label: 'Projekti obnove', to: '/projekti' }, { label: project.title }]"
    />

    <header class="mt-5">
      <div class="flex flex-wrap gap-2">
        <ProjectStatusTag :status="project.status" />
        <PriorityTag v-if="!isCompleted" :priority="project.priority" />
      </div>
      <h1 class="text-h1 mt-3 max-w-[24ch] font-extrabold" tabindex="-1">{{ project.title }}</h1>
      <ul class="text-ink-soft mt-4 flex flex-wrap gap-x-6 gap-y-1.5">
        <li class="flex items-center gap-2">
          <MapPin :size="18" class="shrink-0" aria-hidden="true" />
          {{ location }}
          <span class="text-small">(približna lokacija)</span>
        </li>
        <li class="flex items-center gap-2">
          <CalendarDays :size="18" class="shrink-0" aria-hidden="true" />
          <span>
            Objavljeno
            <time :datetime="project.publishedAt">{{ formatDate(project.publishedAt) }}</time>
            <template v-if="isCompleted && project.completedAt">
              Završeno
              <time :datetime="project.completedAt">{{ formatDate(project.completedAt) }}</time>
            </template>
            <template v-else>
              Poslednja promena:
              <time :datetime="project.lastActivityAt">{{
                formatRelativeDay(project.lastActivityAt)
              }}</time>
            </template>
          </span>
        </li>
      </ul>
    </header>

    <!--
      On a phone the contact comes right after the photographs. On a wide screen it stays next to the
      text while people read.
    -->
    <div
      class="mt-7 grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] xl:gap-x-16"
    >
      <ProjectGallery
        v-if="project.images.length > 0"
        :images="project.images"
        class="lg:col-start-1"
      />
      <ProjectIllustration
        v-else
        :slug="project.slug"
        :is-completed="isCompleted"
        class="aspect-[4/3] w-full object-cover sm:aspect-[3/2]"
      />

      <aside class="space-y-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <ProjectContact :project="project" />
        <section
          v-if="!isCompleted && progressLines(project.progress).length > 0"
          aria-labelledby="progress-title"
        >
          <h2 id="progress-title" class="text-h4">Dokle se stiglo</h2>
          <NeedsProgress :progress="project.progress" class="mt-4 space-y-5" />
          <p class="text-small text-ink-soft mt-4">Računa se samo ono što je porodica potvrdila.</p>
        </section>
        <ProjectShare
          :title="project.title"
          :url="pageUrl"
          :is-completed="isCompleted"
          class="border-rule hidden border-t pt-7 lg:block"
        />
        <ProjectTrust :project="project" class="border-rule hidden border-t pt-7 lg:block" />
      </aside>

      <div class="min-w-0 space-y-14 lg:col-start-1">
        <section aria-label="O projektu" class="space-y-8">
          <ProjectSafety v-if="!isCompleted" :status="project.safetyAssessmentStatus" />
          <div v-for="part in story" :key="part.title" class="max-w-(--container-text)">
            <h2 class="text-h3">{{ part.title }}</h2>
            <p class="user-text mt-2">{{ part.text }}</p>
          </div>
          <p v-if="project.damageTypes.length > 0" class="text-ink-soft">
            Uzrok štete:
            {{
              joinWords(project.damageTypes.map((type) => DAMAGE_TYPE_LABELS[type].toLowerCase()))
            }}
          </p>
        </section>

        <ProjectArrived
          v-if="isCompleted && project.requirements.length > 0"
          :requirements="project.requirements"
        />
        <section v-else-if="!isCompleted" aria-labelledby="needs-title">
          <h2 id="needs-title" class="text-h2">Šta je potrebno</h2>
          <p class="text-ink-soft mt-2 max-w-(--container-text)">
            Možete da obezbedite samo jednu stavku ili njen deo. Uvek se prvo dogovorite sa
            porodicom.
          </p>
          <div v-for="group in groups" :key="group.id" class="mt-8 not-first-of-type:mt-14">
            <div class="border-ink flex flex-wrap items-center gap-x-3 gap-y-1 border-b-2 pb-3">
              <component
                :is="group.icon"
                :size="26"
                class="text-forest shrink-0"
                aria-hidden="true"
              />
              <h3 class="text-h3">{{ group.title }}</h3>
              <p class="text-ink-soft ml-auto">{{ pluralize(group.items.length, group.count) }}</p>
            </div>
            <!-- Two next to each other only where a card stays wide enough for its quantities. -->
            <ul
              class="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)] xl:grid-cols-2"
            >
              <RequirementItem
                v-for="requirement in group.items"
                :key="requirement.id"
                :requirement="requirement"
                :images="imagesOf(requirement.id)"
                @offer="offer(requirement)"
              />
            </ul>
          </div>
        </section>

        <section v-if="project.updates.length > 0" aria-labelledby="updates-title">
          <h2 id="updates-title" class="text-h2 mb-7">Tok obnove</h2>
          <ProjectUpdates :project="project" />
        </section>

        <div class="border-rule grid gap-9 border-t pt-9 sm:grid-cols-2 lg:hidden">
          <ProjectShare :title="project.title" :url="pageUrl" :is-completed="isCompleted" />
          <ProjectTrust :project="project" />
        </div>
      </div>
    </div>

    <ProjectCallBar v-if="project.contact.hasPublicPhone && !isCompleted" />
    <LazyOfferDialog
      v-if="selected"
      v-model="isOffering"
      :project="project"
      :requirement="selected"
    />
  </article>
</template>
