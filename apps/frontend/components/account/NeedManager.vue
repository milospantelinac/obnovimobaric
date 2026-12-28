<script setup lang="ts">
import { Plus } from '@lucide/vue';
import {
  canRecordContributions,
  formatQuantity,
  isEditable,
  LIMITS,
  type OwnerRequirement,
  pluralize,
  PLURALS,
  type RequirementType,
  URGENCY_STATUS_LABELS,
} from '@obnovimo/shared';

/** Everything a family needs of one kind: materials, or services. */
const props = defineProps<{ type: RequirementType }>();

const api = useApi();
const { project, reload } = useManagedProject();
const { isRunning, run } = useAction();

const isMaterial = props.type === 'MATERIAL';
const needs = computed(() => project.value.requirements.filter(({ type }) => type === props.type));
const active = computed(() => needs.value.filter(({ status }) => status !== 'CANCELLED'));
const cancelled = computed(() => needs.value.filter(({ status }) => status === 'CANCELLED'));

const wasPublished = computed(() => project.value.publishedAt !== null);
const canEdit = computed(() => isEditable(project.value.status));
const canConfirm = computed(() => canRecordContributions(project.value.status));
const canAdd = computed(() => canEdit.value && project.value.status !== 'COMPLETED');
const isFull = computed(
  () =>
    project.value.requirements.filter(({ status }) => status !== 'CANCELLED').length >=
    LIMITS.requirementsPerProject,
);

const isAdding = ref(false);
const editing = shallowRef<OwnerRequirement | null>(null);
const confirming = shallowRef<OwnerRequirement | null>(null);
const removing = shallowRef<OwnerRequirement | null>(null);

const isOutstanding = ({ status }: OwnerRequirement): boolean =>
  status === 'OPEN' || status === 'PARTIALLY_FULFILLED';
/** Nobody has reacted to it yet, so it can simply disappear. */
const isUntouched = (need: OwnerRequirement): boolean =>
  need.contributionCount === 0 && need.openOffers === 0;
const deletes = computed(
  () => removing.value !== null && isUntouched(removing.value) && !wasPublished.value,
);

function quantityText(need: OwnerRequirement): string | null {
  if (need.unit === null || need.requiredQuantity === null) return null;
  const required = formatQuantity(need.requiredQuantity, need.unit);
  if (need.confirmedQuantity === 0) return required;
  return `stiglo ${formatQuantity(need.confirmedQuantity, need.unit)} od ${required}`;
}

async function remove(): Promise<void> {
  const need = removing.value;
  if (!need) return;
  const isDeleted = deletes.value;
  const isDone = await run(
    async () => {
      if (isDeleted) await api.requirements.delete(need.id);
      else await api.requirements.cancel(need.id);
      await reload();
    },
    isDeleted ? `Uklonjeno: ${need.title}.` : `Označeno da više nije potrebno: ${need.title}.`,
  );
  if (isDone) removing.value = null;
}

function reopen(need: OwnerRequirement): Promise<boolean> {
  return run(async () => {
    await api.requirements.reopen(need.id);
    await reload();
  }, `Ponovo je na spisku: ${need.title}.`);
}

function erase(need: OwnerRequirement): Promise<boolean> {
  return run(async () => {
    await api.requirements.delete(need.id);
    await reload();
  }, `Obrisano: ${need.title}.`);
}
</script>

<template>
  <div>
    <div v-if="canAdd">
      <UiButton v-if="!isFull" size="lg" @click="isAdding = true">
        <template #icon><Plus :size="22" aria-hidden="true" /></template>
        {{ isMaterial ? 'Dodaj materijal' : 'Dodaj uslugu' }}
      </UiButton>
      <p v-else>
        Projekat može imati najviše {{ LIMITS.requirementsPerProject }} potreba. Označite šta Vam
        više nije potrebno, pa dodajte novu.
      </p>
    </div>
    <p v-else-if="project.status === 'COMPLETED'" class="text-ink-soft">
      Obnova je označena kao završena. Ako Vam treba još nešto, prvo ponovo otvorite projekat.
    </p>

    <UiEmpty
      v-if="active.length === 0"
      :title="isMaterial ? 'Još niste dodali materijal' : 'Još niste dodali nijednu uslugu'"
      class="mt-6"
    >
      <p>
        <template v-if="isMaterial">
          Upišite svaku stvar posebno: crep, letve, prozori. Ljudi tako mogu da donesu baš ono što
          imaju, makar i samo deo.
        </template>
        <template v-else>
          Upišite svaki posao posebno: zidanje, električne instalacije, prevoz, raščišćavanje. Ako
          Vam usluge nisu potrebne, ovaj spisak može da ostane prazan.
        </template>
      </p>
    </UiEmpty>

    <ul v-else class="mt-6 space-y-4">
      <li
        v-for="need in active"
        :key="need.id"
        class="border-rule rounded-surface border p-5"
        :class="isOutstanding(need) ? 'bg-white' : 'bg-sage'"
      >
        <div class="flex flex-wrap gap-2">
          <RequirementStatus :status="need.status" />
          <ArrangementTag :need="need" />
          <PriorityTag v-if="isOutstanding(need)" :priority="need.priority" />
        </div>
        <div class="mt-3 flex flex-wrap items-baseline">
          <h2 class="text-h4">{{ need.title }}</h2>
          <p v-if="quantityText(need)" class="amount">
            <span class="leader" aria-hidden="true" />{{ quantityText(need) }}
          </p>
        </div>
        <UiMeasure
          v-if="need.requiredQuantity !== null && need.confirmedQuantity > 0"
          :done="need.confirmedQuantity"
          :total="need.requiredQuantity"
          class="mt-2"
        />
        <p v-if="need.service?.estimatedScope" class="text-ink-soft mt-1">
          {{ need.service.estimatedScope }}
        </p>
        <p
          v-if="need.urgencyStatus === 'REQUESTED' || need.urgencyStatus === 'DECLINED'"
          class="text-small text-ink-soft mt-1"
        >
          {{ URGENCY_STATUS_LABELS[need.urgencyStatus] }}
        </p>

        <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <UiButton
            v-if="canConfirm && isOutstanding(need)"
            variant="secondary"
            @click="confirming = need"
          >
            {{ isMaterial ? 'Potvrdi prijem' : 'Potvrdi urađen posao'
            }}<span class="sr-only">: {{ need.title }}</span>
          </UiButton>
          <NuxtLink
            v-if="need.openOffers > 0"
            :to="`/nalog/projekti/${project.id}/ponude`"
            class="link flex min-h-11 items-center font-semibold"
            >{{ pluralize(need.openOffers, PLURALS.offer)
            }}<span class="sr-only"> za: {{ need.title }}</span></NuxtLink
          >
          <ArrangementButton v-if="canEdit && wasPublished && isOutstanding(need)" :need="need" />
          <template v-if="canEdit">
            <button type="button" class="link min-h-11" @click="editing = need">
              Izmeni<span class="sr-only">: {{ need.title }}</span>
            </button>
            <button
              v-if="isOutstanding(need)"
              type="button"
              class="link min-h-11"
              @click="removing = need"
            >
              {{ wasPublished || !isUntouched(need) ? 'Više nije potrebno' : 'Ukloni'
              }}<span class="sr-only">: {{ need.title }}</span>
            </button>
          </template>
        </div>
      </li>
    </ul>

    <details v-if="cancelled.length > 0" class="border-rule mt-8 border-y">
      <summary class="link flex min-h-14 items-center font-semibold">
        Više nije potrebno ({{ cancelled.length }})
      </summary>
      <ul class="pb-4">
        <li
          v-for="need in cancelled"
          :key="need.id"
          class="flex flex-wrap items-center justify-between gap-x-6"
        >
          <span>{{ need.title }}</span>
          <span v-if="canEdit" class="flex gap-5">
            <button
              v-if="canAdd"
              type="button"
              class="link min-h-11"
              :disabled="isRunning"
              @click="reopen(need)"
            >
              Ponovo je potrebno<span class="sr-only">: {{ need.title }}</span>
            </button>
            <button
              v-if="isUntouched(need)"
              type="button"
              class="link min-h-11"
              :disabled="isRunning"
              @click="erase(need)"
            >
              Obriši<span class="sr-only">: {{ need.title }}</span>
            </button>
          </span>
        </li>
      </ul>
    </details>

    <NeedDialog
      v-if="isAdding || editing"
      :type="type"
      :need="editing"
      @close="
        isAdding = false;
        editing = null;
      "
    />
    <ContributionDialog
      v-if="confirming"
      :need="confirming"
      :has-offers="confirming.openOffers > 0"
      @close="confirming = null"
    />
    <UiConfirm
      :model-value="removing !== null"
      :title="deletes ? 'Ukloniti sa spiska?' : 'Da li Vam ovo više nije potrebno?'"
      :confirm-label="deletes ? 'Ukloni' : 'Više nije potrebno'"
      :running="isRunning"
      @update:model-value="removing = null"
      @confirm="remove"
    >
      <p class="font-semibold">{{ removing?.title }}</p>
      <p v-if="!deletes">
        Neće se više prikazivati među potrebama. Pomoć koja je već stigla ostaje zabeležena.
      </p>
      <p v-if="removing && removing.openOffers > 0">
        Za ovo imate {{ pluralize(removing.openOffers, PLURALS.offer) }}, i to će se zatvoriti.
        Ljudima koji su ostavili e-poštu poslaćemo poruku, a one koji su ostavili samo telefon
        pozovite Vi.
      </p>
    </UiConfirm>
  </div>
</template>
