<script setup lang="ts">
import { X } from '@lucide/vue';

const { notice, clear } = useNotice();

/**
 * A confirmation leaves by itself, because the page shows the result too and the message would cover
 * the next button. There is time to read it, and it waits while somebody is at it. Problems stay
 * until they are closed.
 */
const isHeld = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
watch([notice, isHeld], ([current], [previous]) => {
  clearTimeout(timer);
  // A message that was closed under the pointer never reports that the pointer has left.
  if (current !== previous) isHeld.value = false;
  if (notice.value?.tone !== 'success' || isHeld.value) return;
  timer = setTimeout(clear, 4000 + notice.value.text.length * 70);
});
onBeforeUnmount(() => clearTimeout(timer));

/**
 * The message lies over the bottom of the page. As much room is added below the page, so that a
 * button at its end can still be scrolled out from under it, also on a small telephone.
 */
const region = useTemplateRef('region');
const room = ref(0);
watch(
  notice,
  (current) => {
    room.value = current ? (region.value?.offsetHeight ?? 0) : 0;
  },
  { flush: 'post' },
);
</script>

<template>
  <!-- The region is always present, because screen readers announce only changes inside it. -->
  <div
    ref="region"
    class="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-4"
    :role="notice?.tone === 'error' ? 'alert' : 'status'"
  >
    <UiAlert
      v-if="notice"
      :tone="notice.tone"
      class="notice shadow-dialog pointer-events-auto w-full max-w-(--container-form)"
      @pointerenter="isHeld = true"
      @pointerleave="isHeld = false"
      @focusin="isHeld = true"
      @focusout="isHeld = false"
    >
      <div class="flex items-start justify-between gap-4">
        <p>{{ notice.text }}</p>
        <button type="button" class="-m-2 shrink-0 p-3" @click="clear">
          <X :size="20" aria-hidden="true" />
          <span class="sr-only">Zatvori poruku</span>
        </button>
      </div>
    </UiAlert>
  </div>
  <div v-if="notice" aria-hidden="true" :style="{ height: `${room}px` }" />
</template>
