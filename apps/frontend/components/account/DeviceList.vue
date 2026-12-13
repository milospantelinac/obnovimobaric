<script setup lang="ts">
import { formatDateTime, type SessionInfo } from '@obnovimo/shared';

/** Where the account is signed in. Somebody who lost a phone can sign it out from here. */
const api = useApi();
const { isRunning, run } = useAction();
const { data, error, status, refresh } = useAsyncData('devices', () => api.auth.sessions());
defineExpose({ refresh });

const SHORT_LIST = 5;
const showsAll = ref(false);
const devices = computed(() => {
  const all = data.value ?? [];
  // This device first, then the ones that were used last.
  const sorted = [...all].sort((a, b) => Number(b.current) - Number(a.current));
  return showsAll.value ? sorted : sorted.slice(0, SHORT_LIST);
});
const hiddenCount = computed(() => (data.value?.length ?? 0) - devices.value.length);
const hasOthers = computed(() => (data.value ?? []).filter(({ current }) => !current).length > 1);

function end(device: SessionInfo): Promise<boolean> {
  return run(
    async () => {
      await api.auth.endSession(device.id);
      await refresh();
    },
    `Odjavljen uređaj: ${deviceName(device.userAgent)}.`,
  );
}
function endOthers(): Promise<boolean> {
  return run(async () => {
    await api.auth.endOtherSessions();
    await refresh();
  }, 'Odjavljeni ste na svim drugim uređajima.');
}
</script>

<template>
  <UiRequest :pending="status === 'pending' && !data" :error="error" @retry="refresh()">
    <ul class="border-ink border-t-2">
      <li
        v-for="device in devices"
        :key="device.id"
        class="border-rule flex flex-wrap items-center justify-between gap-x-6 border-b py-3"
      >
        <div>
          <p class="font-semibold">
            {{ deviceName(device.userAgent) }}
            <span v-if="device.current" class="text-forest">(ovaj uređaj)</span>
          </p>
          <p class="text-small text-ink-soft">
            Poslednji put korišćen: {{ formatDateTime(device.lastUsedAt) }}
          </p>
        </div>
        <button
          v-if="!device.current"
          type="button"
          class="link min-h-11"
          :disabled="isRunning"
          @click="end(device)"
        >
          Odjavi<span class="sr-only"> uređaj {{ deviceName(device.userAgent) }}</span>
        </button>
      </li>
    </ul>
    <div class="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
      <UiButton v-if="hasOthers" variant="secondary" :loading="isRunning" @click="endOthers"
        >Odjavi sve ostale uređaje</UiButton
      >
      <button v-if="hiddenCount > 0" type="button" class="link min-h-11" @click="showsAll = true">
        Prikaži još {{ hiddenCount }}
      </button>
    </div>
  </UiRequest>
</template>
