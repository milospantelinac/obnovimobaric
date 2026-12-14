<script setup lang="ts">
import {
  type AdminProject,
  formatQuantity,
  LIMITS,
  type OwnerRequirement,
  URGENCY_CRITERION_LABELS,
  URGENCY_STATUS_LABELS,
} from '@obnovimo/shared';

/** The needs of a family, with the two things that administrators decide about them. */
const props = defineProps<{ project: AdminProject }>();
const emit = defineEmits<{ changed: [] }>();

const api = useApi();
const notice = useNotice();
const { isRunning, run } = useAction();
const declining = shallowRef<OwnerRequirement | null>(null);
const redacting = shallowRef<OwnerRequirement | null>(null);

const needs = computed(() =>
  // Requests come first: they are what somebody opened this page for.
  [...props.project.requirements].sort(
    (a, b) => Number(b.urgencyStatus === 'REQUESTED') - Number(a.urgencyStatus === 'REQUESTED'),
  ),
);

function approve(need: OwnerRequirement): Promise<boolean> {
  return run(async () => {
    await api.admin.decideUrgency(need.id, { approve: true });
    emit('changed');
  }, `Oznaka „hitno” je potvrđena: ${need.title}.`);
}
async function decline(reason: string): Promise<void> {
  if (!declining.value) return;
  await api.admin.decideUrgency(declining.value.id, { approve: false, reason });
  emit('changed');
}

const form = useForm({
  initial: () => ({ title: '', description: '', reason: '' }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.redactRequirementSchema),
  submit: async (values) => {
    if (redacting.value) await api.admin.redactRequirement(redacting.value.id, values);
  },
});
function redact(need: OwnerRequirement): void {
  form.reset({ title: need.title, description: need.description ?? '', reason: '' });
  redacting.value = need;
}
function onRedacted(): void {
  redacting.value = null;
  notice.success('Tekst je izmenjen. Porodica je obaveštena.');
  emit('changed');
}
</script>

<template>
  <div>
    <p v-if="needs.length === 0" class="text-ink-soft">Nema nijedne potrebe.</p>
    <ul v-else class="space-y-4">
      <li
        v-for="need in needs"
        :key="need.id"
        class="border-rule rounded-surface border p-5"
        :class="
          need.status === 'OPEN' || need.status === 'PARTIALLY_FULFILLED' ? 'bg-white' : 'bg-sage'
        "
      >
        <div class="flex flex-wrap gap-2">
          <RequirementStatus :status="need.status" />
          <PriorityTag :priority="need.priority" />
        </div>
        <div class="mt-3 flex flex-wrap items-baseline">
          <h3 class="text-h4">{{ need.title }}</h3>
          <p v-if="need.requiredQuantity !== null && need.unit" class="amount">
            <span class="leader" aria-hidden="true" />{{
              formatQuantity(need.requiredQuantity, need.unit)
            }}
          </p>
        </div>
        <RequirementFacts :requirement="need" class="mt-2" />
        <p v-if="need.description" class="user-text text-ink-soft mt-2">{{ need.description }}</p>

        <div
          v-if="need.urgencyStatus === 'REQUESTED'"
          class="border-amber bg-amber-soft rounded-surface mt-3 border p-4"
        >
          <p class="font-semibold">Porodica traži oznaku „hitno”</p>
          <p v-if="need.urgencyCriterion" class="mt-1">
            Razlog: {{ URGENCY_CRITERION_LABELS[need.urgencyCriterion] }}
          </p>
          <p class="text-small mt-1">
            Uporedite razlog sa opisom i fotografijama. Oznaka nije procena bezbednosti kuće.
          </p>
          <div class="mt-3 flex flex-wrap gap-3">
            <UiButton :loading="isRunning" @click="approve(need)"
              >Potvrdi<span class="sr-only"> hitno: {{ need.title }}</span></UiButton
            >
            <UiButton variant="secondary" @click="declining = need"
              >Ne potvrđuj<span class="sr-only"> hitno: {{ need.title }}</span></UiButton
            >
          </div>
        </div>
        <p v-else-if="need.urgencyStatus !== 'NOT_REQUESTED'" class="text-small text-ink-soft mt-2">
          {{ URGENCY_STATUS_LABELS[need.urgencyStatus] }}
        </p>

        <button type="button" class="link mt-1 min-h-11" @click="redact(need)">
          Ukloni privatne podatke<span class="sr-only">: {{ need.title }}</span>
        </button>
      </li>
    </ul>

    <UiReason
      v-if="declining"
      title="Zašto oznaka nije potvrđena?"
      label="Objašnjenje za porodicu"
      hint="Na primer: prozori su već zatvoreni folijom, pa kuća trenutno nije izložena kiši."
      confirm-label="Ne potvrđuj"
      :maxlength="500"
      :action="decline"
      done="Potreba ostaje označena kao važna. Porodica je obaveštena."
      @close="declining = null"
    >
      <p class="font-semibold">{{ declining.title }}</p>
    </UiReason>

    <UiDialog
      :model-value="redacting !== null"
      title="Uklonite privatne podatke"
      :dirty="form.isDirty.value"
      @update:model-value="redacting = null"
    >
      <UiForm :form="form" class="space-y-6" @sent="onRedacted">
        <UiInput
          v-model="form.values.title"
          name="title"
          label="Naziv"
          :maxlength="LIMITS.requirementTitle.max"
        />
        <UiTextarea
          v-model="form.values.description"
          name="description"
          label="Napomena"
          optional
          :rows="4"
          :maxlength="1000"
        />
        <UiTextarea
          v-model="form.values.reason"
          name="reason"
          label="Šta ste uklonili i zašto?"
          hint="Porodica će ovo dobiti e-poštom. Nemojte ponavljati sam podatak."
          :rows="3"
          :maxlength="1000"
        />
        <UiCaptcha />
        <div class="flex flex-col gap-3 sm:flex-row">
          <UiButton type="submit" :loading="form.isSubmitting.value">Sačuvaj</UiButton>
          <UiButton variant="quiet" @click="redacting = null">Odustani</UiButton>
        </div>
      </UiForm>
    </UiDialog>
  </div>
</template>
