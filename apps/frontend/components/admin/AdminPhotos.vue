<script setup lang="ts">
import { EyeOff } from '@lucide/vue';
import { type AdminProject, IMAGE_KIND_LABELS, type OwnerImage } from '@obnovimo/shared';

/** All photographs of a project, large enough to notice a face, a document or a number plate. */
defineProps<{ project: AdminProject }>();
const emit = defineEmits<{ changed: [] }>();

const api = useApi();
const { isRunning, run } = useAction();
const hiding = shallowRef<OwnerImage | null>(null);

async function hide(reason: string): Promise<void> {
  if (!hiding.value) return;
  await api.admin.hideImage(hiding.value.id, { hidden: true, reason });
  emit('changed');
}
function show(image: OwnerImage): Promise<boolean> {
  return run(async () => {
    await api.admin.hideImage(image.id, { hidden: false });
    emit('changed');
  }, 'Fotografija je ponovo vidljiva.');
}
</script>

<template>
  <div>
    <p v-if="project.images.length === 0" class="text-ink-soft">Nema fotografija.</p>
    <ul v-else class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-5">
      <li
        v-for="(image, index) in project.images"
        :key="image.id"
        class="border-rule rounded-surface flex flex-col overflow-hidden border bg-white"
      >
        <a :href="imageUrl(image.id, 'large')" target="_blank" rel="noopener" class="block">
          <PrivatePhoto
            :image="image"
            class="bg-sage aspect-4/3 w-full object-contain"
            :class="{ 'opacity-50': image.hiddenReason }"
          />
          <span class="sr-only"
            >Uvećaj fotografiju {{ index + 1 }} (otvara se u novoj kartici)</span
          >
        </a>
        <div class="flex flex-1 flex-col p-4">
          <p class="text-small">
            <span class="font-semibold">{{ IMAGE_KIND_LABELS[image.kind] }}</span><template
              v-if="image.isCover"
              >, naslovna</template
            >
          </p>
          <p v-if="image.caption" class="user-text text-small text-ink-soft">{{ image.caption }}</p>
          <p v-if="image.hiddenReason" class="text-small mt-1 flex gap-1.5">
            <EyeOff :size="18" class="mt-0.5 shrink-0" aria-hidden="true" />
            <span>Sakrivena. {{ image.hiddenReason }}</span>
          </p>
          <button
            v-if="image.hiddenReason"
            type="button"
            class="link mt-auto min-h-11 self-start"
            :disabled="isRunning"
            @click="show(image)"
          >
            Ponovo prikaži<span class="sr-only"> fotografiju {{ index + 1 }}</span>
          </button>
          <button
            v-else
            type="button"
            class="link mt-auto min-h-11 self-start"
            @click="hiding = image"
          >
            Sakrij<span class="sr-only"> fotografiju {{ index + 1 }}</span>
          </button>
        </div>
      </li>
    </ul>

    <UiReason
      v-if="hiding"
      title="Sakriti fotografiju?"
      label="Razlog"
      hint="Porodica će ga dobiti e-poštom. Na primer: vidi se registarska tablica."
      confirm-label="Sakrij"
      danger
      :maxlength="500"
      :action="hide"
      done="Fotografija više nije javna. Porodica je obaveštena."
      @close="hiding = null"
    >
      <PrivatePhoto :image="hiding" class="max-h-48 w-auto" />
    </UiReason>
  </div>
</template>
