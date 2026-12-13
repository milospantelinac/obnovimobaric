<script setup lang="ts">
import { X } from '@lucide/vue';

const props = defineProps<{
  title: string;
  wide?: boolean;
  /** Something has been typed and not saved: ask before throwing it away. */
  dirty?: boolean;
}>();
const isOpen = defineModel<boolean>({ required: true });

const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const titleId = useId();
useDialog(dialog, isOpen);

function close(): void {
  const isCertain =
    !props.dirty || window.confirm('Niste sačuvali izmene. Da li želite da zatvorite prozor?');
  if (isCertain) isOpen.value = false;
}
</script>

<template>
  <!--
    Clicking next to the window doesn't close it: a slip of the finger must not throw away a form
    that somebody has just filled in.
  -->
  <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- Escape -->
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="bg-paper text-ink shadow-dialog sm:rounded-surface fixed inset-0 m-auto h-full max-h-none w-full max-w-none overflow-y-auto overscroll-contain sm:h-fit sm:max-h-[90vh]"
    :class="wide ? 'sm:max-w-(--container-text)' : 'sm:max-w-(--container-form)'"
    @cancel.prevent="close"
    @keydown.esc.prevent="close"
    @close="isOpen = false"
  >
    <template v-if="isOpen">
      <div
        class="border-rule bg-paper sticky top-0 z-10 flex items-start justify-between gap-4 border-b px-5 py-4 sm:px-7"
      >
        <h2 :id="titleId" class="text-h3">{{ title }}</h2>
        <button
          type="button"
          class="rounded-control hover:bg-sage -my-1.5 -mr-2 flex min-h-11 items-center gap-1.5 px-3 font-semibold"
          @click="close"
        >
          <X :size="20" aria-hidden="true" />
          Zatvori
        </button>
      </div>
      <div class="px-5 py-6 sm:px-7">
        <slot />
      </div>
    </template>
  </dialog>
</template>
