<script setup lang="ts">
import type { AdminAction, AdminProject } from '@obnovimo/shared';
import type { ModerateProjectInput } from '@obnovimo/shared/schemas';

/** Everything that can be decided about a project in its present state. */
const props = defineProps<{ project: AdminProject }>();
const emit = defineEmits<{ changed: [] }>();

const api = useApi();
const { isRunning, run } = useAction();
const deciding = ref<AdminAction | null>(null);

interface Decision {
  label: string;
  title: string;
  explanation: string;
  confirm: string;
  done: string;
  danger?: boolean;
  /** What the family will read. Approvals need no explanation. */
  reason?: { label: string; hint: string };
}
const DECISIONS: Record<AdminAction, Decision> = {
  APPROVE: {
    label: 'Odobri i objavi',
    title: 'Objaviti projekat?',
    explanation:
      'Projekat će odmah biti javan, a porodica će dobiti poruku. Time potvrđujete da je tekst razumljiv i da se u njemu i na fotografijama ne vidi ništa privatno.',
    confirm: 'Objavi',
    done: 'Projekat je objavljen. Porodica je obaveštena.',
  },
  REQUEST_CHANGES: {
    label: 'Zatraži izmene',
    title: 'Šta treba ispraviti?',
    explanation: 'Projekat se vraća porodici. Kada ga ispravi, ponovo će ga poslati na pregled.',
    confirm: 'Pošalji porodici',
    done: 'Projekat je vraćen porodici na ispravku.',
    reason: {
      label: 'Poruka za porodicu',
      hint: 'Napišite tačno šta i na kom mestu treba da se promeni.',
    },
  },
  REJECT: {
    label: 'Odbij',
    title: 'Odbiti projekat?',
    explanation:
      'Odbijen projekat ne može ponovo da se pošalje. Ako nešto može da se ispravi, bolje je da zatražite izmene.',
    confirm: 'Odbij projekat',
    done: 'Projekat je odbijen. Porodica je obaveštena.',
    danger: true,
    reason: { label: 'Razlog', hint: 'Porodica će ga dobiti e-poštom.' },
  },
  SUSPEND: {
    label: 'Ukloni sa sajta',
    title: 'Ukloniti projekat sa sajta?',
    explanation:
      'Projekat odmah prestaje da bude javan, zajedno sa fotografijama i kontaktom. Porodica može da ga ispravi i ponovo pošalje na pregled.',
    confirm: 'Ukloni sa sajta',
    done: 'Projekat više nije javan. Porodica je obaveštena.',
    danger: true,
    reason: { label: 'Razlog', hint: 'Porodica će ga dobiti e-poštom.' },
  },
  RESTORE: {
    label: 'Vrati na sajt',
    title: 'Vratiti projekat na sajt?',
    explanation: 'Projekat će odmah ponovo biti javan, a porodica će dobiti poruku.',
    confirm: 'Vrati na sajt',
    done: 'Projekat je ponovo javan.',
  },
};
const decision = computed(() => (deciding.value ? DECISIONS[deciding.value] : null));

async function decide(text: string, note: string): Promise<void> {
  const action = deciding.value;
  if (!action) return;
  // Without a message for the family, the only field is the note for colleagues.
  const input = DECISIONS[action].reason
    ? { action, reason: text, internalNote: note }
    : { action, internalNote: text };
  await api.admin.moderate(props.project.id, input as ModerateProjectInput);
  emit('changed');
}

function markReviewed(): Promise<boolean> {
  return run(async () => {
    await api.admin.markReviewed(props.project.id);
    emit('changed');
  }, 'Izmene su označene kao pregledane.');
}
</script>

<template>
  <div>
    <UiAlert
      v-if="project.changedAfterReview"
      tone="warning"
      title="Izmenjen posle pregleda"
      class="mb-5"
    >
      <p>Porodica je nešto promenila. Pogledajte tekst, potrebe i fotografije.</p>
      <UiButton variant="secondary" class="mt-4" :loading="isRunning" @click="markReviewed"
        >Izmene su u redu</UiButton
      >
    </UiAlert>

    <div v-if="project.availableActions.length > 0" class="flex flex-wrap gap-3">
      <UiButton
        v-for="action in project.availableActions"
        :key="action"
        :variant="
          DECISIONS[action].danger ? 'danger' : DECISIONS[action].reason ? 'secondary' : 'primary'
        "
        @click="deciding = action"
        >{{ DECISIONS[action].label }}</UiButton
      >
    </div>
    <p v-else class="text-ink-soft">U ovom stanju nema ništa da se odluči.</p>

    <UiReason
      v-if="decision"
      :title="decision.title"
      :label="decision.reason?.label ?? 'Interna beleška'"
      :hint="decision.reason?.hint ?? 'Vide je samo administratori.'"
      :field="decision.reason ? 'reason' : 'internalNote'"
      :optional="!decision.reason"
      :with-note="Boolean(decision.reason)"
      :confirm-label="decision.confirm"
      :danger="Boolean(decision.danger)"
      :done="decision.done"
      :action="decide"
      @close="deciding = null"
    >
      <p>{{ decision.explanation }}</p>
    </UiReason>
  </div>
</template>
