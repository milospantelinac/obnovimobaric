<script setup lang="ts">
import {
  formatDate,
  formatQuantity,
  PAGE_SIZES,
  type ProjectDetail,
  type PublicProjectUpdate,
} from '@obnovimo/shared';

const props = defineProps<{ project: ProjectDetail }>();
const api = useApi();
const { isRunning, run } = useAction();

const older = ref<PublicProjectUpdate[]>([]);
const page = ref(1);
const hasMore = ref(props.project.updates.length >= PAGE_SIZES.directory);
const updates = computed(() => [...props.project.updates, ...older.value]);

async function loadOlder(): Promise<void> {
  await run(async () => {
    const next = await api.projects.updates(props.project.id, page.value + 1);
    const shown = new Set(updates.value.map((update) => update.id));
    older.value.push(...next.items.filter((update) => !shown.has(update.id)));
    page.value = next.page;
    hasMore.value = next.page < next.totalPages;
  });
}
</script>

<template>
  <ol class="border-ink ml-2 border-l-2">
    <li v-for="update in updates" :key="update.id" class="relative pb-8 pl-7 last:pb-0">
      <span
        class="bg-paper border-ink absolute top-1.5 -left-[0.5625rem] h-4 w-4 border-2"
        :class="{
          'bg-forest': update.type !== 'FAMILY_UPDATE' && update.type !== 'REQUIREMENT_ADDED',
        }"
        aria-hidden="true"
      />
      <p class="text-small text-ink-soft">
        <time :datetime="update.createdAt">{{ formatDate(update.createdAt) }}</time>
      </p>
      <h3 class="text-h4 mt-0.5">{{ updateHeading(update) }}</h3>
      <p v-if="update.quantity !== null && update.unit" class="figures mt-0.5 font-medium">
        {{ formatQuantity(update.quantity, update.unit) }}
      </p>
      <p v-if="update.body" class="user-text mt-1.5 max-w-(--container-text)">{{ update.body }}</p>
      <p v-if="update.recognizedDonor" class="mt-1.5">
        Pomoć je pružila organizacija
        <NuxtLink :to="`/organizacije/${update.recognizedDonor.slug}`" class="link">{{
          update.recognizedDonor.name
        }}</NuxtLink>.
      </p>
      <ul v-if="update.images.length > 0" class="mt-3 flex flex-wrap gap-2">
        <li v-for="image in update.images" :key="image.id">
          <a :href="imageUrl(image.id, 'large')" target="_blank" rel="noopener">
            <UiPhoto :image="image" sizes="12rem" class="bg-sage h-32 w-48 object-cover" />
            <span class="sr-only">(otvara se u novoj kartici)</span>
          </a>
        </li>
      </ul>
    </li>
  </ol>
  <UiButton v-if="hasMore" variant="secondary" class="mt-8" :loading="isRunning" @click="loadOlder">
    Prikaži starije
  </UiButton>
</template>
