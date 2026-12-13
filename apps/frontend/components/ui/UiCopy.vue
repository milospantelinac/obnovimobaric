<script setup lang="ts">
import { Check, Copy } from '@lucide/vue';

const props = defineProps<{ text: string; label: string }>();
const state = ref<'idle' | 'copied' | 'failed'>('idle');

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.text);
    state.value = 'copied';
  } catch {
    // Not available over plain HTTP and in some browsers inside other applications.
    state.value = 'failed';
  }
  window.setTimeout(() => (state.value = 'idle'), 4000);
}
</script>

<template>
  <div>
    <UiButton variant="secondary" block @click="copy">
      <template #icon>
        <component :is="state === 'copied' ? Check : Copy" :size="20" aria-hidden="true" />
      </template>
      {{ state === 'copied' ? 'Kopirano' : label }}
    </UiButton>
    <p role="status" class="text-small text-ink-soft" :class="{ 'mt-2': state === 'failed' }">
      <span v-if="state === 'copied'" class="sr-only">Kopirano</span>
      <template v-else-if="state === 'failed'">
        Automatsko kopiranje nije uspelo. Označite i kopirajte ručno:
        <span class="select-all">{{ text }}</span>
      </template>
    </p>
  </div>
</template>
