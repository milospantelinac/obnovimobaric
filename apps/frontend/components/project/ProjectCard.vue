<script setup lang="ts">
import { ArrowRight, Images, MapPin } from '@lucide/vue';
import { pluralize, PLURALS, type ProjectCard } from '@obnovimo/shared';

/**
 * A project in a list: whom to help, and with what. The whole story is on its own page.
 *
 * On a phone the photograph is a small square next to the title, everywhere else it lies above it.
 */
const props = withDefaults(
  defineProps<{ project: ProjectCard; eager?: boolean; headingLevel?: 2 | 3 }>(),
  { headingLevel: 3 },
);

const isCompleted = computed(() => props.project.status === 'COMPLETED');
const needs = computed(() =>
  props.project.topNeeds.map((need) => ({
    ...need,
    icon: categoryIcon(need.category),
    quantity: cardQuantity(need),
  })),
);
const otherNeeds = computed(() => props.project.outstandingCount - props.project.topNeeds.length);
const arrived = computed(() => (isCompleted.value ? arrivedLines(props.project.progress) : []));

/** That a published project needs help is clear from the list below, so only the rest is said. */
const hasStatus = computed(() => props.project.status !== 'PUBLISHED');
const hasPriority = computed(
  () => !isCompleted.value && ['HIGH', 'URGENT'].includes(props.project.priority),
);
</script>

<template>
  <article
    class="group border-rule rounded-surface hover:border-forest focus-within:border-forest relative flex flex-col overflow-hidden border bg-white"
  >
    <div class="flex gap-3 p-3.5 pb-0 sm:block sm:p-0">
      <div
        class="bg-sage max-sm:rounded-control relative aspect-square w-[min(6.25rem,30vw)] shrink-0 self-start overflow-hidden sm:aspect-auto sm:h-37 sm:w-full"
      >
        <UiPhoto
          v-if="project.cover"
          :image="project.cover"
          :eager="eager ?? false"
          sizes="(min-width: 80rem) 18rem, (min-width: 64rem) 20rem, (min-width: 40rem) 50vw, 9rem"
          class="h-full w-full object-cover"
        />
        <ProjectIllustration
          v-else
          :slug="project.slug"
          :is-completed="isCompleted"
          small
          class="aspect-square w-full object-cover sm:aspect-auto sm:h-37"
        />
        <p
          v-if="project.photoCount > 0"
          class="bg-ink/75 rounded-control text-compact figures absolute right-1.5 bottom-1.5 flex items-center gap-1.5 px-1.5 font-semibold text-white sm:right-2.5 sm:bottom-2.5 sm:px-2 sm:py-0.5"
        >
          <Images :size="15" class="shrink-0" aria-hidden="true" />
          <span aria-hidden="true">{{ project.photoCount }}</span>
          <span class="sr-only">{{ pluralize(project.photoCount, PLURALS.photo) }}</span>
        </p>
      </div>

      <div class="min-w-0 flex-1 sm:px-4 sm:pt-3.5">
        <div
          v-if="hasStatus || hasPriority"
          class="mb-1.5 flex flex-wrap gap-1.5 sm:absolute sm:top-2.5 sm:left-2.5 sm:mb-0"
        >
          <PriorityTag v-if="hasPriority" :priority="project.priority" />
          <ProjectStatusTag v-if="hasStatus" :status="project.status" />
        </div>
        <component :is="`h${headingLevel}`" class="text-h4 line-clamp-2 leading-snug">
          <!-- The link covers the whole card, but a screen reader hears only the title. -->
          <NuxtLink
            :to="`/projekti/${project.slug}`"
            class="underline-offset-4 group-hover:underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-forest-dark focus-visible:after:outline-solid"
            >{{ cardTitle(project) }}</NuxtLink
          >
        </component>
        <p class="text-compact text-ink-soft mt-1 flex items-center gap-1.5">
          <MapPin :size="16" class="shrink-0" aria-hidden="true" />
          <span class="truncate">{{ cardLocation(project.location) }}</span>
        </p>
      </div>
    </div>

    <div class="text-compact flex flex-1 flex-col px-3.5 pt-2.5 pb-2.5 sm:px-4">
      <div v-if="needs.length > 0">
        <h4 class="text-compact font-sans font-semibold">Još je potrebno</h4>
        <ul class="mt-1.5 space-y-1.5">
          <li v-for="need in needs" :key="need.id" class="flex items-center gap-2">
            <component :is="need.icon" :size="17" class="text-forest shrink-0" aria-hidden="true" />
            <span class="flex min-w-0 flex-1 items-baseline gap-1.5">
              <span class="truncate">{{ need.title }}</span>
              <template v-if="need.quantity">
                <span class="leader" aria-hidden="true" />
                <span class="figures shrink-0 font-semibold">{{ need.quantity }}</span>
              </template>
            </span>
          </li>
          <li v-if="otherNeeds > 0" class="text-ink-soft pl-[25px]">
            + još {{ pluralize(otherNeeds, PLURALS.material) }}
          </li>
        </ul>
      </div>

      <div v-if="arrived.length > 0">
        <h4 class="text-compact font-sans font-semibold">Obezbeđeno</h4>
        <ul class="mt-1.5 space-y-1.5">
          <li v-for="line in arrived" :key="line.label" class="flex items-baseline gap-1.5">
            <span>{{ line.label }}</span>
            <span class="leader" aria-hidden="true" />
            <span class="figures shrink-0 font-semibold">{{ line.text }}</span>
          </li>
        </ul>
      </div>

      <div class="mt-auto pt-2.5">
        <NeedsProgress
          v-if="!isCompleted"
          :progress="project.progress"
          compact
          class="grid grid-cols-[repeat(auto-fit,minmax(min(8.25rem,100%),1fr))] items-end gap-x-3 gap-y-2 sm:grid-cols-1"
        />
        <p
          class="text-forest text-small border-rule mt-2.5 flex items-center justify-between gap-2 border-t pt-2 font-semibold"
          aria-hidden="true"
        >
          Pogledaj projekat
          <ArrowRight :size="18" />
        </p>
      </div>
    </div>
  </article>
</template>
