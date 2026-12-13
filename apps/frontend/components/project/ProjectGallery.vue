<script setup lang="ts">
import { ArrowLeft, ArrowRight, Expand, X } from '@lucide/vue';
import { IMAGE_KIND_LABELS, type PublicImage } from '@obnovimo/shared';

const props = defineProps<{ images: PublicImage[] }>();

const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const isOpen = ref(false);
const index = ref(0);
useDialog(dialog, isOpen);

/** The cover first, then the rest in the order chosen by the family. */
const ordered = computed(() => [
  ...props.images.filter((image) => image.isCover),
  ...props.images.filter((image) => !image.isCover),
]);
const current = computed(() => ordered.value[index.value]);
const THUMBNAILS = 4;
const hidden = computed(() => ordered.value.length - 1 - THUMBNAILS);

const pairs = computed(() =>
  props.images.flatMap((after) => {
    const before = props.images.find((image) => image.id === after.beforeImageId);
    return before ? [{ before, after }] : [];
  }),
);

function open(at: number): void {
  index.value = at;
  isOpen.value = true;
}

function move(step: number): void {
  const count = ordered.value.length;
  index.value = (index.value + step + count) % count;
}

let touchStart = 0;
function onTouchStart(event: TouchEvent): void {
  touchStart = event.changedTouches[0]?.clientX ?? 0;
}
function onTouchEnd(event: TouchEvent): void {
  const distance = (event.changedTouches[0]?.clientX ?? 0) - touchStart;
  if (Math.abs(distance) > 60) move(distance > 0 ? -1 : 1);
}

const isWide = (image: PublicImage): boolean => image.width >= image.height;
</script>

<template>
  <section v-if="ordered[0]" aria-label="Fotografije">
    <button
      type="button"
      class="group bg-sage relative block w-full overflow-hidden"
      @click="open(0)"
    >
      <UiPhoto
        :image="ordered[0]"
        eager
        sizes="(min-width: 64rem) 50rem, 100vw"
        class="aspect-[4/3] w-full sm:aspect-[3/2]"
        :class="isWide(ordered[0]) ? 'object-cover' : 'object-contain'"
      />
      <span
        class="text-small bg-paper border-ink rounded-control group-hover:bg-sage absolute right-3 bottom-3 flex items-center gap-2 border px-3 py-2 font-semibold"
      >
        <Expand :size="18" aria-hidden="true" /> Uvećaj
      </span>
    </button>

    <ul v-if="ordered.length > 1" class="mt-2 grid grid-cols-4 gap-2">
      <li v-for="(image, offset) in ordered.slice(1, 1 + THUMBNAILS)" :key="image.id">
        <button
          type="button"
          class="bg-sage relative block w-full overflow-hidden hover:opacity-90"
          @click="open(offset + 1)"
        >
          <UiPhoto
            :image="image"
            sizes="(min-width: 64rem) 12rem, 25vw"
            class="aspect-square w-full object-cover sm:aspect-[4/3]"
          />
          <span
            v-if="offset === THUMBNAILS - 1 && hidden > 0"
            class="bg-ink/75 font-display text-h3 absolute inset-0 flex items-center justify-center font-extrabold text-white"
          >
            <span aria-hidden="true">+{{ hidden }}</span>
            <span class="sr-only">i još {{ hidden }}</span>
          </span>
        </button>
      </li>
    </ul>

    <div v-if="pairs.length > 0" class="mt-10 space-y-8">
      <h2 class="text-h2">Pre i posle</h2>
      <div v-for="pair in pairs" :key="pair.after.id" class="grid gap-3 sm:grid-cols-2">
        <figure
          v-for="side in [
            { label: 'Pre', image: pair.before },
            { label: 'Posle', image: pair.after },
          ]"
          :key="side.label"
        >
          <UiPhoto
            :image="side.image"
            sizes="(min-width: 64rem) 25rem, (min-width: 40rem) 50vw, 100vw"
            class="bg-sage aspect-[4/3] w-full object-cover"
          />
          <figcaption class="mt-2">
            <strong class="font-semibold">{{ side.label }}</strong>
            <template v-if="side.image.caption">: {{ side.image.caption }}</template>
          </figcaption>
        </figure>
      </div>
    </div>

    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- arrows, Escape -->
    <dialog
      ref="dialog"
      aria-label="Fotografije projekta"
      class="on-dark bg-ink fixed inset-0 m-0 h-full max-h-none w-full max-w-none text-white"
      @cancel.prevent="isOpen = false"
      @close="isOpen = false"
      @keydown.left.prevent="move(-1)"
      @keydown.right.prevent="move(1)"
      @keydown.esc="isOpen = false"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <div v-if="isOpen && current" class="flex h-full flex-col">
        <div class="flex items-center justify-between gap-4 p-3 sm:p-4">
          <p class="figures" role="status">Fotografija {{ index + 1 }} od {{ ordered.length }}</p>
          <button
            type="button"
            class="rounded-control flex min-h-12 items-center gap-2 border border-white px-4 font-semibold hover:bg-white/15"
            @click="isOpen = false"
          >
            <X :size="20" aria-hidden="true" /> Zatvori
          </button>
        </div>
        <div class="relative min-h-0 flex-1">
          <UiPhoto
            :key="current.id"
            :image="current"
            eager
            sizes="100vw"
            class="absolute inset-0 h-full w-full object-contain"
          />
        </div>
        <div class="flex items-center justify-between gap-4 p-3 sm:p-4">
          <button
            type="button"
            class="rounded-control flex min-h-12 min-w-12 items-center justify-center border border-white hover:bg-white/15"
            :class="{ invisible: ordered.length < 2 }"
            @click="move(-1)"
          >
            <ArrowLeft :size="24" aria-hidden="true" />
            <span class="sr-only">Prethodna fotografija</span>
          </button>
          <p class="text-center">
            <strong class="font-semibold">{{ IMAGE_KIND_LABELS[current.kind] }}</strong>
            <span class="block">{{ current.caption ?? current.alt }}</span>
          </p>
          <button
            type="button"
            class="rounded-control flex min-h-12 min-w-12 items-center justify-center border border-white hover:bg-white/15"
            :class="{ invisible: ordered.length < 2 }"
            @click="move(1)"
          >
            <ArrowRight :size="24" aria-hidden="true" />
            <span class="sr-only">Sledeća fotografija</span>
          </button>
        </div>
      </div>
    </dialog>
  </section>
</template>
