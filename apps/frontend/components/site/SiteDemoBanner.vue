<script setup lang="ts">
import { FlaskConical } from '@lucide/vue';

const { data: initiative } = useInitiative();
useSeoMeta({ robots: () => (initiative.value?.isDemo ? 'noindex, nofollow' : undefined) });
</script>

<template>
  <aside
    v-if="initiative?.isDemo"
    class="bg-amber-soft border-amber border-b"
    aria-label="Napomena o podacima"
  >
    <p class="shell text-small flex gap-3 py-2.5">
      <FlaskConical :size="20" class="text-amber mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        <strong class="font-semibold">Probna verzija sajta.</strong>
        Porodice, projekti, fotografije i brojevi telefona su izmišljeni.
      </span>
    </p>
  </aside>
</template>
