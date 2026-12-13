<script setup lang="ts">
import { ArrowLeft, ArrowRight, Pencil, Star, Trash2 } from '@lucide/vue';
import {
  IMAGE_KIND_LABELS,
  IMAGE_KINDS,
  type ImageKind,
  LIMITS,
  type OwnerImage,
} from '@obnovimo/shared';

const props = defineProps<{
  /** What new photographs show. In the wizard it is always the damage. */
  defaultKind: ImageKind;
  chooseKind?: boolean;
}>();

const api = useApi();
const { project, reload } = useManagedProject();
const { isRunning, run } = useAction();

const kind = ref<ImageKind>(props.defaultKind);
const kinds = IMAGE_KINDS.map((value) => ({ value, label: IMAGE_KIND_LABELS[value] }));
const images = computed(() => project.value.images);
const isFull = computed(() => images.value.length >= LIMITS.imagesPerProject);

const { uploads, isSending, hasFailed, add, retry, remove } = usePhotoUpload({
  projectId: project.value.id,
  kind: () => kind.value,
  onUploaded: (image) => {
    const isFirst = project.value.images.length === 0;
    project.value = {
      ...project.value,
      images: [...project.value.images, { ...image, isCover: image.isCover || isFirst }],
    };
  },
});
useUnsavedChanges(() => isSending.value || hasFailed.value);

const editing = shallowRef<OwnerImage | null>(null);
const removing = shallowRef<OwnerImage | null>(null);

async function arrange(imageIds: string[], coverImageId?: string): Promise<void> {
  project.value = {
    ...project.value,
    images: await api.projects.orderImages(project.value.id, { imageIds, coverImageId }),
  };
}

function move(image: OwnerImage, distance: -1 | 1): Promise<boolean> {
  const ids = images.value.map(({ id }) => id);
  const from = ids.indexOf(image.id);
  ids.splice(from, 1);
  ids.splice(from + distance, 0, image.id);
  return run(() => arrange(ids));
}

function makeCover(image: OwnerImage): Promise<boolean> {
  return run(
    () =>
      arrange(
        images.value.map(({ id }) => id),
        image.id,
      ),
    'Naslovna fotografija je promenjena.',
  );
}

async function confirmRemoval(): Promise<void> {
  const image = removing.value;
  if (!image) return;
  await run(async () => {
    await api.projects.deleteImage(project.value.id, image.id);
    await reload();
  }, 'Fotografija je obrisana.');
  removing.value = null;
}
</script>

<template>
  <div class="space-y-8">
    <UiAlert tone="warning" title="Pre nego što dodate fotografiju, pogledajte šta se na njoj vidi">
      <p>
        Neka na njoj ne bude lica dece, dokumenata, tablica automobila, kućnog broja ni natpisa sa
        imenom ulice. Mesto snimanja i podatke o telefonu brišemo automatski.
      </p>
    </UiAlert>

    <div class="space-y-5">
      <UiChoices
        v-if="chooseKind"
        v-model="kind"
        name="kind"
        legend="Šta se vidi na novim fotografijama?"
        :options="kinds"
      />
      <PhotoPicker v-if="!isFull" label="Dodaj fotografije" @pick="add" />
      <p v-else>
        Dostigli ste najveći broj fotografija ({{ LIMITS.imagesPerProject }}). Da biste dodali novu,
        prvo obrišite neku.
      </p>
      <PhotoUploads :uploads="uploads" @retry="retry" @remove="remove" />
    </div>

    <section v-if="images.length > 0" aria-labelledby="photos-title">
      <h2 id="photos-title" class="text-h3">Dodate fotografije ({{ images.length }})</h2>
      <p class="text-ink-soft mt-1">
        Naslovna se vidi na spisku projekata i kada neko podeli link. Ostale se prikazuju ovim
        redom.
      </p>
      <ol class="mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-6">
        <li
          v-for="(image, index) in images"
          :key="image.id"
          class="border-rule rounded-surface flex flex-col overflow-hidden border bg-white"
        >
          <div class="relative">
            <PrivatePhoto
              :image="image"
              class="bg-sage aspect-4/3 w-full object-cover"
              :class="{ 'opacity-50': image.hiddenReason }"
            />
            <UiTag v-if="image.isCover" :icon="Star" tone="good" class="absolute top-3 left-3"
              >Naslovna</UiTag
            >
          </div>
          <div class="flex flex-1 flex-col p-4">
            <p class="font-semibold">{{ IMAGE_KIND_LABELS[image.kind] }}</p>
            <p v-if="image.caption" class="text-ink-soft">{{ image.caption }}</p>
            <p v-if="image.hiddenReason" class="text-danger mt-1">
              Administrator je sakrio ovu fotografiju. Razlog: {{ image.hiddenReason }}
            </p>
            <div class="mt-auto flex flex-wrap items-center gap-x-4 pt-3">
              <button
                type="button"
                class="link flex min-h-11 items-center gap-1.5"
                @click="editing = image"
              >
                <Pencil :size="18" aria-hidden="true" />
                Opis<span class="sr-only"> fotografije {{ index + 1 }}</span>
              </button>
              <button
                v-if="!image.isCover && !image.hiddenReason"
                type="button"
                class="link flex min-h-11 items-center gap-1.5"
                @click="makeCover(image)"
              >
                <Star :size="18" aria-hidden="true" />
                Postavi kao naslovnu
              </button>
              <button
                type="button"
                class="link flex min-h-11 items-center gap-1.5"
                @click="removing = image"
              >
                <Trash2 :size="18" aria-hidden="true" />
                Obriši<span class="sr-only"> fotografiju {{ index + 1 }}</span>
              </button>
            </div>
            <div v-if="images.length > 1" class="border-rule mt-2 flex gap-2 border-t pt-2">
              <button
                type="button"
                class="hover:bg-sage rounded-control flex min-h-11 min-w-11 items-center justify-center disabled:opacity-35"
                :disabled="index === 0 || isRunning"
                @click="move(image, -1)"
              >
                <ArrowLeft :size="20" aria-hidden="true" />
                <span class="sr-only">Pomeri fotografiju {{ index + 1 }} napred</span>
              </button>
              <button
                type="button"
                class="hover:bg-sage rounded-control flex min-h-11 min-w-11 items-center justify-center disabled:opacity-35"
                :disabled="index === images.length - 1 || isRunning"
                @click="move(image, 1)"
              >
                <ArrowRight :size="20" aria-hidden="true" />
                <span class="sr-only">Pomeri fotografiju {{ index + 1 }} nazad</span>
              </button>
              <span class="text-ink-soft text-small self-center">{{ index + 1 }}. po redu</span>
            </div>
          </div>
        </li>
      </ol>
    </section>

    <PhotoDialog v-if="editing" :image="editing" @close="editing = null" />
    <UiConfirm
      :model-value="removing !== null"
      title="Obrisati ovu fotografiju?"
      confirm-label="Obriši"
      danger
      :running="isRunning"
      @update:model-value="removing = null"
      @confirm="confirmRemoval"
    >
      <PrivatePhoto v-if="removing" :image="removing" class="max-h-56 w-auto" />
      <p>Biće trajno uklonjena sa sajta i sa servera.</p>
    </UiConfirm>
  </div>
</template>
