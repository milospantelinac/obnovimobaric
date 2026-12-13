<script setup lang="ts">
import type { PhotoUpload } from '~/composables/usePhotoUpload';

/** What is being sent, what is waiting and what failed. */
defineProps<{ uploads: PhotoUpload[] }>();
const emit = defineEmits<{ retry: [upload: PhotoUpload]; remove: [key: string] }>();

function stateText({ state, progress }: PhotoUpload): string {
  if (state === 'waiting') return 'Čeka na red';
  return progress < 1 ? `Šalje se, ${Math.round(progress * 100)}%` : 'Skoro gotovo…';
}
</script>

<template>
  <ul v-if="uploads.length > 0" class="border-ink border-t-2" aria-live="polite">
    <li v-for="upload in uploads" :key="upload.key" class="border-rule border-b py-4">
      <div class="flex flex-wrap items-baseline justify-between gap-x-4">
        <span class="min-w-0 break-long">{{ upload.name }}</span>
        <span v-if="upload.state !== 'failed'" class="text-ink-soft figures">{{
          stateText(upload)
        }}</span>
      </div>
      <progress
        v-if="upload.state === 'sending'"
        :value="upload.progress"
        max="1"
        :aria-label="`Slanje fotografije ${upload.name}`"
        class="mt-2 h-2 w-full"
      />
      <template v-if="upload.state === 'failed'">
        <p class="text-danger mt-1 font-medium">{{ upload.error }}</p>
        <div class="mt-2 flex flex-wrap gap-x-5">
          <button type="button" class="link min-h-11 font-semibold" @click="emit('retry', upload)">
            Pokušaj ponovo
          </button>
          <button type="button" class="link min-h-11" @click="emit('remove', upload.key)">
            Odustani od ove fotografije
          </button>
        </div>
      </template>
    </li>
  </ul>
</template>
