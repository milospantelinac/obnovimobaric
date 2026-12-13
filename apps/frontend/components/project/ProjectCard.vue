<script setup lang="ts">
import { ArrowRight, MapPin } from '@lucide/vue';
import { pluralize, PLURALS, type ProjectCard } from '@obnovimo/shared';

const props = withDefaults(
  defineProps<{ project: ProjectCard; eager?: boolean; headingLevel?: 2 | 3 }>(),
  { headingLevel: 3 },
);

const location = computed(() =>
  [props.project.location.settlement, props.project.location.area].filter(Boolean).join(', '),
);
const isCompleted = computed(() => props.project.status === 'COMPLETED');
const otherNeeds = computed(() => props.project.outstandingCount - props.project.topNeeds.length);
const arrived = computed(() => (isCompleted.value ? arrivedLines(props.project.progress) : []));
</script>

<template>
  <article
    class="group border-rule rounded-surface hover:border-forest relative flex flex-col overflow-hidden border bg-white focus-within:border-forest"
  >
    <div class="bg-sage aspect-[3/2] overflow-hidden">
      <UiPhoto
        v-if="project.cover"
        :image="project.cover"
        :eager="eager ?? false"
        sizes="(min-width: 64rem) 24rem, (min-width: 40rem) 50vw, 100vw"
        class="h-full w-full object-cover"
      />
      <ProjectIllustration
        v-else
        :slug="project.slug"
        :is-completed="isCompleted"
        class="aspect-[3/2] w-full object-cover"
      />
    </div>

    <div class="flex flex-1 flex-col p-5">
      <div class="flex flex-wrap gap-2">
        <ProjectStatusTag :status="project.status" />
        <PriorityTag v-if="!isCompleted" :priority="project.priority" />
      </div>
      <component :is="`h${headingLevel}`" class="text-h3 mt-3">
        <!-- The link covers the whole card, but a screen reader hears only the title. -->
        <NuxtLink
          :to="`/projekti/${project.slug}`"
          class="underline-offset-4 group-hover:underline after:absolute after:inset-0"
          >{{ project.title }}</NuxtLink
        >
      </component>
      <p class="text-small text-ink-soft mt-1.5 flex items-center gap-1.5">
        <MapPin :size="16" class="shrink-0" aria-hidden="true" />
        {{ location }}
      </p>
      <p class="user-text mt-3">{{ project.summary }}</p>

      <div v-if="project.topNeeds.length > 0" class="mt-5">
        <h4 class="text-small font-sans font-semibold">Još je potrebno</h4>
        <ul class="mt-1.5">
          <li
            v-for="need in project.topNeeds"
            :key="need.id"
            class="flex items-baseline gap-2 py-1"
          >
            <span class="min-w-0">{{ need.title }}</span>
            <template v-if="remainingText(need)">
              <span class="leader" aria-hidden="true" />
              <span class="figures shrink-0 font-medium">{{ remainingText(need) }}</span>
            </template>
          </li>
          <li v-if="otherNeeds > 0" class="text-ink-soft py-1">
            i još {{ pluralize(otherNeeds, PLURALS.requirement) }}
          </li>
        </ul>
      </div>

      <div v-if="arrived.length > 0" class="mt-5">
        <h4 class="text-small font-sans font-semibold">Obezbeđeno</h4>
        <ul class="mt-1.5">
          <li v-for="line in arrived" :key="line.label" class="flex items-baseline gap-2 py-1">
            <span>{{ line.label }}</span>
            <span class="leader" aria-hidden="true" />
            <span class="figures shrink-0 font-medium">{{ line.text }}</span>
          </li>
        </ul>
      </div>

      <div class="mt-auto pt-5">
        <NeedsProgress
          v-if="!isCompleted"
          :progress="project.progress"
          compact
          class="text-small space-y-4"
        />
        <p
          class="text-forest border-rule mt-5 flex items-center gap-2 border-t pt-4 font-semibold"
          aria-hidden="true"
        >
          {{ isCompleted ? 'Pogledajte obnovu' : 'Kako možete da pomognete' }}
          <ArrowRight :size="20" />
        </p>
      </div>
    </div>
  </article>
</template>
