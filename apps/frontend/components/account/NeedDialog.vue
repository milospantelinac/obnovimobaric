<script setup lang="ts">
import {
  type CategoryInfo,
  formatQuantity,
  LIMITS,
  MATERIAL_CONDITION_LABELS,
  MATERIAL_CONDITIONS,
  type MaterialCondition,
  MEASUREMENT_UNITS,
  type MeasurementUnit,
  type OwnerRequirement,
  type Priority,
  type RequirementType,
  UNITS,
  URGENCY_CRITERIA,
  URGENCY_CRITERION_LABELS,
  type UrgencyCriterion,
} from '@obnovimo/shared';
import type { RequirementInput } from '@obnovimo/shared/schemas';

/** One thing a family needs. Asks for what helpers must know, and folds away everything else. */
const props = defineProps<{ type: RequirementType; need: OwnerRequirement | null }>();
const emit = defineEmits<{ close: [] }>();

interface NeedValues {
  type: RequirementType;
  categoryId: string;
  title: string;
  description: string;
  priority: Priority;
  urgencyCriterion: UrgencyCriterion | null;
  requiredQuantity: number | null;
  unit: MeasurementUnit;
  condition: MaterialCondition;
  dimensions: string;
  specifications: string;
  estimatedScope: string;
  estimatedDuration: string;
  workersNeeded: number | null;
  requiredQualifications: string;
  safetyRestrictions: string;
}

const api = useApi();
const notice = useNotice();
const { project, reload } = useManagedProject();
const isOpen = ref(true);
watch(isOpen, () => emit('close'));

const isMaterial = props.type === 'MATERIAL';
const { data: categories, error: categoriesError } = useAsyncData<CategoryInfo[]>(
  `categories:${props.type}`,
  () => api.categories(props.type),
  { default: () => [] },
);

function toValues(need: OwnerRequirement | null): NeedValues {
  return {
    type: props.type,
    categoryId: need?.categoryId ?? '',
    title: need?.title ?? '',
    description: need?.description ?? '',
    priority: requestedPriority(need),
    urgencyCriterion: need?.urgencyCriterion ?? null,
    requiredQuantity: need?.requiredQuantity ?? null,
    unit: need?.unit ?? 'PIECE',
    condition: need?.material?.condition ?? 'NEW_OR_REUSABLE',
    dimensions: need?.material?.dimensions ?? '',
    specifications: need?.material?.specifications ?? '',
    estimatedScope: need?.service?.estimatedScope ?? '',
    estimatedDuration: need?.service?.estimatedDuration ?? '',
    workersNeeded: need?.service?.workersNeeded ?? null,
    requiredQualifications: need?.service?.requiredQualifications ?? '',
    safetyRestrictions: need?.service?.safetyRestrictions ?? '',
  };
}

/** Until a moderator answers, "urgent" is stored as "important". The form shows what was asked. */
function requestedPriority(need: OwnerRequirement | null): Priority {
  if (!need) return 'NORMAL';
  return need.urgencyStatus === 'REQUESTED' ? 'URGENT' : need.priority;
}

const form = useForm<NeedValues>({
  initial: () => toValues(props.need),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.requirementSchema),
  submit: async (values) => {
    const input = values as RequirementInput;
    if (props.need) await api.requirements.update(props.need.id, input);
    else await api.requirements.create(project.value.id, input);
    await reload();
  },
});

const groups = computed(() => {
  const list = categories.value.map((category) => ({ ...category, slug: category.id }));
  return categoryGroups(list);
});
const category = computed(() => categories.value.find(({ id }) => id === form.values.categoryId));

/** The category already says what it is, so most people can leave the name as it is. */
watch(category, (next, previous) => {
  if (!next) return;
  const isUntouched = form.values.title === '' || form.values.title === previous?.name;
  if (isUntouched) form.values.title = next.name;
  if (next.defaultUnit && !props.need) form.values.unit = next.defaultUnit;
});

const units = MEASUREMENT_UNITS.map((value) => ({ value, label: UNITS[value].label }));
const conditions = MATERIAL_CONDITIONS.map((value) => ({
  value,
  label: MATERIAL_CONDITION_LABELS[value],
}));
const priorities: { value: Priority; label: string; hint: string }[] = [
  { value: 'NORMAL', label: 'Uobičajeno', hint: 'Potrebno je za obnovu.' },
  { value: 'HIGH', label: 'Važno', hint: 'Bez toga drugi radovi ne mogu da se nastave.' },
  {
    value: 'URGENT',
    label: 'Hitno',
    hint: 'Samo ako dom nije zaštićen ili u njemu ne može da se živi.',
  },
  { value: 'LOW', label: 'Može da sačeka', hint: 'Na primer završni radovi.' },
];
const criteria = URGENCY_CRITERIA.map((value) => ({
  value,
  label: URGENCY_CRITERION_LABELS[value],
}));

/** Once something has arrived, the unit can't change: 10 sheets can't become 10 square metres. */
const arrived = computed(() =>
  props.need?.unit && props.need.confirmedQuantity > 0
    ? formatQuantity(props.need.confirmedQuantity, props.need.unit)
    : null,
);
const hasDetails = Boolean(
  props.need &&
  (props.need.description ||
    props.need.material?.specifications ||
    props.need.service?.estimatedDuration ||
    props.need.service?.workersNeeded ||
    props.need.service?.requiredQualifications ||
    props.need.service?.safetyRestrictions),
);

const added = ref('');
const addsAnother = ref(false);

function onSent(): void {
  if (addsAnother.value) {
    added.value = form.values.title;
    form.reset(toValues(null));
    document.getElementById(fieldId(form.id, 'categoryId'))?.focus();
    return;
  }
  notice.success(props.need ? 'Izmene su sačuvane.' : `Dodato: ${form.values.title}.`);
  isOpen.value = false;
}

const title = computed(() => {
  if (isMaterial) return props.need ? 'Izmena materijala' : 'Dodajte materijal';
  return props.need ? 'Izmena usluge' : 'Dodajte uslugu';
});
</script>

<template>
  <UiDialog v-model="isOpen" :title="title" :dirty="form.isDirty.value">
    <UiAlert v-if="added" tone="success" class="mb-6" role="status">
      Dodato: {{ added }}. Sada unesite sledeće.
    </UiAlert>
    <UiAlert v-if="categoriesError" tone="error" class="mb-6">
      Spisak kategorija nije učitan. Zatvorite prozor i pokušajte ponovo.
    </UiAlert>

    <UiForm :form="form" class="space-y-7" @sent="onSent">
      <UiSelect
        v-model="form.values.categoryId"
        name="categoryId"
        :label="isMaterial ? 'Koji materijal Vam je potreban?' : 'Koja usluga Vam je potrebna?'"
        placeholder="Izaberite sa spiska"
        :options="isMaterial ? groups[0]?.options : []"
        :groups="isMaterial ? [] : groups"
      />
      <UiInput
        v-model="form.values.title"
        name="title"
        label="Naziv"
        :hint="
          isMaterial
            ? 'Što preciznije, to bolje. Na primer: „Beli PVC prozor, dvokrilni”.'
            : 'Na primer: „Ugradnja četiri prozora”.'
        "
        :maxlength="LIMITS.requirementTitle.max"
      />

      <template v-if="isMaterial">
        <div class="grid gap-x-6 gap-y-7 sm:grid-cols-2">
          <UiQuantity
            v-model="form.values.requiredQuantity"
            name="requiredQuantity"
            label="Koliko Vam ukupno treba?"
            :suffix="arrived && need?.unit ? UNITS[need.unit].label : undefined"
          />
          <UiSelect
            v-if="!arrived"
            v-model="form.values.unit"
            name="unit"
            label="Jedinica mere"
            :options="units"
          />
          <p v-else class="text-small text-ink-soft self-end">
            Već je stiglo: {{ arrived }}. Količina ne može biti manja od toga, a jedinica mere više
            ne može da se menja.
          </p>
        </div>
        <UiInput
          v-model="form.values.dimensions"
          name="dimensions"
          label="Dimenzije"
          hint="Na primer: 120 × 140 cm."
          optional
          :maxlength="120"
        />
        <UiChoices
          v-model="form.values.condition"
          name="condition"
          legend="Može li i polovan, ako je ispravan?"
          :options="conditions"
        />
      </template>

      <UiInput
        v-else
        v-model="form.values.estimatedScope"
        name="estimatedScope"
        label="Koliki je posao?"
        hint="Na primer: zamena crepa na krovu od oko 80 m²."
        optional
        :maxlength="200"
      />

      <UiAlert v-if="category?.safetyNote" tone="warning">{{ category.safetyNote }}</UiAlert>

      <div>
        <UiChoices
          v-model="form.values.priority"
          name="priority"
          legend="Koliko je važno?"
          :options="priorities"
        />
        <div v-if="form.values.priority === 'URGENT'" class="mt-5 space-y-4">
          <UiChoices
            v-model="form.values.urgencyCriterion"
            name="urgencyCriterion"
            legend="Zbog čega je hitno?"
            :options="criteria"
          />
          <p class="text-small text-ink-soft">
            Oznaku „hitno” potvrđuje administrator. Dok je ne potvrdi, piše „važno”. Ona ne znači da
            je neko pregledao kuću i procenio da li je bezbedna.
          </p>
        </div>
        <p v-if="need?.urgencyStatus === 'DECLINED'" class="text-small text-ink-soft mt-3">
          Administrator nije potvrdio oznaku „hitno” za ovu potrebu.
        </p>
      </div>

      <details class="border-rule border-y" :open="hasDetails">
        <summary class="link flex min-h-14 items-center font-semibold">
          Dodajte još podataka (nije obavezno)
        </summary>
        <div class="space-y-7 pt-3 pb-7">
          <UiTextarea
            v-if="isMaterial"
            v-model="form.values.specifications"
            name="specifications"
            label="Posebni zahtevi"
            hint="Vrsta, boja, debljina, proizvođač, ako je važno da se uklopi sa postojećim."
            optional
            :rows="3"
            :maxlength="1000"
          />
          <template v-else>
            <UiInput
              v-model="form.values.estimatedDuration"
              name="estimatedDuration"
              label="Koliko bi posao trajao?"
              hint="Na primer: dva dana."
              optional
              :maxlength="80"
            />
            <UiQuantity
              v-model="form.values.workersNeeded"
              name="workersNeeded"
              label="Koliko je ljudi potrebno?"
              optional
            />
            <UiInput
              v-model="form.values.requiredQualifications"
              name="requiredQualifications"
              label="Koja stručnost je potrebna?"
              hint="Na primer: električar sa licencom."
              optional
              :maxlength="200"
            />
            <UiTextarea
              v-model="form.values.safetyRestrictions"
              name="safetyRestrictions"
              label="Na šta treba paziti?"
              hint="Na primer: na sprat se ne ulazi dok inženjer ne pregleda ploču."
              optional
              :rows="3"
              :maxlength="500"
            />
          </template>
          <UiTextarea
            v-model="form.values.description"
            name="description"
            label="Napomena"
            optional
            :rows="3"
            :maxlength="1000"
          />
        </div>
      </details>

      <UiCaptcha />
      <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <UiButton
          type="submit"
          :loading="form.isSubmitting.value && !addsAnother"
          @click="addsAnother = false"
          >Sačuvaj</UiButton
        >
        <UiButton
          v-if="!need"
          type="submit"
          variant="secondary"
          :loading="form.isSubmitting.value && addsAnother"
          @click="addsAnother = true"
          >Sačuvaj i dodaj još</UiButton
        >
      </div>
    </UiForm>
  </UiDialog>
</template>
