<script setup lang="ts">
import { type AdminProject, formatDate, type OwnerProjectUpdate } from '@obnovimo/shared';

/** The timeline of a project. Only posts with the family's own words can contain something private. */
const props = defineProps<{ project: AdminProject }>();
const emit = defineEmits<{ changed: [] }>();

const api = useApi();
const { isRunning, run } = useAction();
const hiding = shallowRef<OwnerProjectUpdate | null>(null);
const posts = computed(() => props.project.updates.filter(({ body, title }) => body || title));

async function hide(reason: string): Promise<void> {
  if (!hiding.value) return;
  await api.admin.hideUpdate(hiding.value.id, { hidden: true, reason });
  emit('changed');
}
function show(update: OwnerProjectUpdate): Promise<boolean> {
  return run(async () => {
    await api.admin.hideUpdate(update.id, { hidden: false });
    emit('changed');
  }, 'Objava je ponovo vidljiva.');
}
</script>

<template>
  <div>
    <p v-if="posts.length === 0" class="text-ink-soft">Nema objava.</p>
    <ul v-else class="space-y-3">
      <li
        v-for="update in posts"
        :key="update.id"
        class="border-rule rounded-surface border p-5"
        :class="update.isHidden ? 'bg-sage' : 'bg-white'"
      >
        <p class="text-small text-ink-soft">
          {{ formatDate(update.createdAt) }}
          <strong v-if="update.isHidden" class="text-ink">Sakrivena</strong>
        </p>
        <h3 class="text-h4">{{ updateHeading(update) }}</h3>
        <p v-if="update.body" class="user-text mt-1">{{ update.body }}</p>
        <button
          v-if="update.isHidden"
          type="button"
          class="link min-h-11"
          :disabled="isRunning"
          @click="show(update)"
        >
          Ponovo prikaži<span class="sr-only">: {{ updateHeading(update) }}</span>
        </button>
        <button v-else type="button" class="link min-h-11" @click="hiding = update">
          Sakrij<span class="sr-only">: {{ updateHeading(update) }}</span>
        </button>
      </li>
    </ul>
    <UiReason
      v-if="hiding"
      title="Sakriti objavu?"
      label="Razlog"
      hint="Porodica će ga dobiti e-poštom."
      confirm-label="Sakrij"
      danger
      :maxlength="500"
      :action="hide"
      done="Objava više nije javna. Porodica je obaveštena."
      @close="hiding = null"
    >
      <p class="font-semibold">{{ updateHeading(hiding) }}</p>
    </UiReason>
  </div>
</template>
