<script setup lang="ts">
/**
 * Says which cookies there are. It doesn't ask for anything, because there are only necessary ones,
 * and a question without a real choice would be misleading. If the site ever gets cookies for
 * statistics or advertising, this has to become a question with "no" as easy as "yes".
 */
const SEEN = 'ob_cookie_notice';

const isVisible = ref(false);

// Some browsers refuse access to the storage. Then the notice comes back on the next visit.
onMounted(() => {
  try {
    isVisible.value = localStorage.getItem(SEEN) === null;
  } catch {
    isVisible.value = true;
  }
});

function close(): void {
  isVisible.value = false;
  try {
    localStorage.setItem(SEEN, '1');
  } catch {
    // See above.
  }
}
</script>

<template>
  <section
    v-if="isVisible"
    aria-label="Obaveštenje o kolačićima"
    class="cookie-notice border-ink bg-paper fixed inset-x-0 bottom-0 z-30 border-t-2"
  >
    <div
      class="shell flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8"
    >
      <p class="text-small">
        Koristimo samo neophodne kolačiće, i to tek kada se prijavite na nalog. Kolačića za reklame
        i praćenje nema.
        <NuxtLink to="/politika-privatnosti#kolacici" class="link">Više o kolačićima</NuxtLink>
      </p>
      <UiButton class="shrink-0" @click="close">U redu</UiButton>
    </div>
  </section>
</template>
