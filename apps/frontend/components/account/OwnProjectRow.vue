<script setup lang="ts">
import { type OwnerProjectSummary, pluralize, PLURALS } from '@obnovimo/shared';

/** One project in "Moj nalog", with the single most useful next step. */
const props = defineProps<{ project: OwnerProjectSummary }>();

const address = computed(() => `/nalog/projekti/${props.project.id}`);
const isUnfinished = computed(() => ['DRAFT', 'CHANGES_REQUESTED'].includes(props.project.status));
const lines = computed(() => progressLines(props.project.progress));
</script>

<template>
  <li class="border-rule grid gap-x-7 gap-y-4 border-b py-6 sm:grid-cols-[11rem_minmax(0,1fr)]">
    <PrivatePhoto
      v-if="project.cover"
      :image="project.cover"
      decorative
      class="bg-sage aspect-4/3 w-full object-cover sm:w-44"
    />
    <img
      v-else
      :src="illustrationUrl(project.slug, project.status === 'COMPLETED')"
      alt=""
      width="1600"
      height="1200"
      class="hidden aspect-4/3 w-44 object-cover sm:block"
    />
    <div class="min-w-0">
      <ProjectStateTag :status="project.status" :suspended="project.suspended" />
      <h3 class="text-h3 mt-2">
        <NuxtLink :to="address" class="hover:text-forest underline-offset-4 hover:underline">{{
          project.title
        }}</NuxtLink>
      </h3>
      <ul v-if="!isUnfinished && lines.length > 0" class="text-ink-soft mt-1">
        <li v-for="line in lines" :key="line.key">{{ line.label }}: {{ line.text }}</li>
      </ul>
      <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <UiButton v-if="isUnfinished" :to="`/prijavi-stetu/${project.id}`">
          {{ project.status === 'DRAFT' ? 'Nastavi prijavu' : 'Ispravi i pošalji ponovo' }}
        </UiButton>
        <UiButton v-else :to="address" variant="secondary">Otvori projekat</UiButton>
        <NuxtLink
          v-if="project.openOffers > 0"
          :to="`${address}/ponude`"
          class="link flex min-h-11 items-center font-semibold"
          >{{ pluralize(project.openOffers, PLURALS.offer) }}</NuxtLink
        >
      </div>
    </div>
  </li>
</template>
