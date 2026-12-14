<script setup lang="ts">
import {
  DAMAGE_TYPE_LABELS,
  DAMAGE_TYPES,
  LIMITS,
  type OwnerProject,
  SAFETY_ASSESSMENT_LABELS,
  SAFETY_ASSESSMENT_STATUSES,
} from '@obnovimo/shared';
import type { ProjectDraftInput } from '@obnovimo/shared/schemas';

/** What happened, where, and whether somebody qualified has to look at the house first. */
defineProps<{
  submitLabel: string;
  /** In the wizard: people can save what they have and look for the rest later. */
  allowUnfinished?: boolean;
}>();
const emit = defineEmits<{ saved: []; unfinished: [] }>();

const api = useApi();
const { project } = useManagedProject();
const { data: initiative } = await useInitiative();

const toValues = (source: OwnerProject): ProjectDraftInput => ({
  title: source.title,
  settlementId: source.settlementId,
  approximateLocation: source.approximateLocation ?? '',
  damageTypes: [...source.damageTypes],
  description: source.description,
  safetyAssessmentStatus: source.safetyAssessmentStatus,
  damageDescription: source.damageDescription ?? '',
  assistanceSummary: source.assistanceSummary ?? '',
  completedWorkSummary: source.completedWorkSummary ?? '',
});

let isUnfinished = false;
const form = useForm<ProjectDraftInput>({
  initial: () => toValues(project.value),
  schema: async () => {
    const { projectDetailsSchema, projectDraftSchema } = await import('@obnovimo/shared/schemas');
    return isUnfinished ? projectDraftSchema : projectDetailsSchema;
  },
  submit: async (values) => {
    project.value = await api.projects.update(project.value.id, values);
  },
});
useUnsavedChanges(() => form.isDirty.value);

async function saveUnfinished(): Promise<void> {
  isUnfinished = true;
  const isSaved = await form.submit();
  isUnfinished = false;
  if (isSaved) emit('unfinished');
}

const settlements = computed(() =>
  (initiative.value?.settlements ?? []).map(({ id, name }) => ({ value: id, label: name })),
);
const damageTypes = DAMAGE_TYPES.map((value) => ({ value, label: DAMAGE_TYPE_LABELS[value] }));
const assessments = SAFETY_ASSESSMENT_STATUSES.map((value) => ({
  value,
  label: SAFETY_ASSESSMENT_LABELS[value],
}));
const hasMore = Boolean(
  project.value.damageDescription ||
  project.value.assistanceSummary ||
  project.value.completedWorkSummary,
);
const needsExpert = computed(() =>
  ['REQUIRED', 'UNSURE'].includes(form.values.safetyAssessmentStatus),
);
</script>

<template>
  <UiForm :form="form" class="space-y-7" @sent="emit('saved')">
    <UiInput
      v-model="form.values.title"
      name="title"
      label="Naslov projekta"
      hint="Na primer: „Obnova krova i prozora”. Bez prezimena i adrese."
      :maxlength="LIMITS.title.max"
    />
    <UiChoices
      v-model="form.values.damageTypes"
      name="damageTypes"
      legend="Šta je izazvalo štetu?"
      :options="damageTypes"
      columns
    />
    <UiTextarea
      v-model="form.values.description"
      name="description"
      label="Šta se dogodilo i šta je oštećeno?"
      hint="Nekoliko rečenica, svojim rečima. Ne upisujte telefon, adresu ni broj računa."
      :rows="7"
      :maxlength="LIMITS.description.max"
    />
    <UiSelect
      v-if="settlements.length > 1"
      v-model="form.values.settlementId"
      name="settlementId"
      label="Mesto"
      :options="settlements"
    />
    <UiInput
      v-model="form.values.approximateLocation"
      name="approximateLocation"
      label="Približna lokacija"
      hint="Na primer: „blizu škole”. Bez ulice i broja. Tačnu adresu dajete lično, kada se dogovorite."
      optional
      :maxlength="80"
    />
    <div>
      <UiChoices
        v-model="form.values.safetyAssessmentStatus"
        name="safetyAssessmentStatus"
        legend="Da li kuću prvo treba da pregleda stručno lice?"
        hint="Na primer, ako ima pukotina u zidovima, ulegnut krov ili oštećene instalacije."
        :options="assessments"
      />
      <UiAlert v-if="needsExpert" tone="warning" class="mt-4">
        Ne ulazite u oštećene delove kuće i ne dozvolite drugima da rade dok nadležni ili inženjer
        ne potvrde da je bezbedno. To će pisati i na stranici projekta.
      </UiAlert>
    </div>

    <details class="border-rule border-y" :open="hasMore">
      <summary class="link flex min-h-14 items-center font-semibold">
        Dodajte još podataka (nije obavezno)
      </summary>
      <div class="space-y-7 pt-3 pb-7">
        <UiTextarea
          v-model="form.values.damageDescription"
          name="damageDescription"
          label="Oštećenja po delovima kuće"
          hint="Krov, zidovi, prozori, instalacije…"
          optional
          :maxlength="LIMITS.longText.max"
        />
        <UiTextarea
          v-model="form.values.assistanceSummary"
          name="assistanceSummary"
          label="Koja pomoć bi Vam najviše značila?"
          optional
          :rows="4"
          :maxlength="LIMITS.longText.max"
        />
        <UiTextarea
          v-model="form.values.completedWorkSummary"
          name="completedWorkSummary"
          label="Šta je do sada urađeno?"
          optional
          :rows="4"
          :maxlength="LIMITS.longText.max"
        />
      </div>
    </details>

    <UiCaptcha />
    <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <UiButton type="submit" size="lg" :loading="form.isSubmitting.value">{{
        submitLabel
      }}</UiButton>
      <UiButton v-if="allowUnfinished" variant="quiet" size="lg" @click="saveUnfinished">
        Sačuvaj i završi kasnije
      </UiButton>
    </div>
  </UiForm>
</template>
