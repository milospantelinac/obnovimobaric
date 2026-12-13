<script setup lang="ts">
import { type AdminProject, formatDate } from '@obnovimo/shared';

/**
 * A note that somebody competent has checked the damage. The site shows where the confirmation comes
 * from, so it can't be used as a general stamp of approval.
 */
const props = defineProps<{ project: AdminProject }>();
const emit = defineEmits<{ changed: [] }>();

const api = useApi();
const isRecording = ref(false);
const isRemoving = ref(false);
const isVerified = computed(() => props.project.damageVerificationStatus === 'VERIFIED');

async function record(source: string, internalNote: string): Promise<void> {
  await api.admin.verifyDamage(props.project.id, { verified: true, source, internalNote });
  emit('changed');
}
async function remove(reason: string, internalNote: string): Promise<void> {
  await api.admin.verifyDamage(props.project.id, { verified: false, reason, internalNote });
  emit('changed');
}
</script>

<template>
  <div>
    <template v-if="isVerified">
      <p>
        Zabeležena je<template v-if="project.damageVerifiedAt">
          {{ formatDate(project.damageVerifiedAt) }}</template
        >
      </p>
      <p>Izvor: {{ project.damageVerificationSource }}</p>
      <button type="button" class="link mt-1 min-h-11" @click="isRemoving = true">
        Ukloni ovu belešku
      </button>
    </template>
    <template v-else>
      <p class="text-ink-soft max-w-(--container-text)">
        Nije zabeležena, i to piše na stranici projekta. Zabeležite je samo ako ste videli zapisnik
        ili drugi dokument stručnog lica ili nadležne službe. Sam dokument nemojte čuvati na sajtu.
      </p>
      <button type="button" class="link mt-1 min-h-11" @click="isRecording = true">
        Zabeleži nezavisnu proveru
      </button>
    </template>

    <UiReason
      v-if="isRecording"
      title="Nezavisna provera štete"
      label="Ko je i kada proverio štetu?"
      hint="Ovo će biti javno. Na primer: „Zapisnik opštinske komisije za procenu štete od 3. 12. 2026.” Bez imena i prezimena."
      field="source"
      confirm-label="Zabeleži"
      with-note
      :maxlength="200"
      :action="record"
      done="Provera je zabeležena i vidi se na stranici projekta."
      @close="isRecording = false"
    />
    <UiReason
      v-if="isRemoving"
      title="Ukloniti belešku o proveri?"
      label="Razlog"
      confirm-label="Ukloni"
      danger
      with-note
      :action="remove"
      done="Beleška o proveri je uklonjena."
      @close="isRemoving = false"
    />
  </div>
</template>
