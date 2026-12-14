<script setup lang="ts">
import {
  type AdminCategory,
  HELP_GROUP_LABELS,
  HELP_GROUPS,
  MEASUREMENT_UNITS,
  type MeasurementUnit,
  type RequirementType,
  UNITS,
} from '@obnovimo/shared';
import type { CategoryInput } from '@obnovimo/shared/schemas';

/** One category of materials or services. */
const props = defineProps<{ type: RequirementType; category: AdminCategory | null }>();
const emit = defineEmits<{ changed: []; close: [] }>();

const api = useApi();
const notice = useNotice();
const isOpen = ref(true);
watch(isOpen, () => emit('close'));
const isMaterial = props.type === 'MATERIAL';

const form = useForm({
  initial: () => ({
    type: props.type,
    name: props.category?.name ?? '',
    group: props.category?.group ?? (isMaterial ? 'MATERIAL' : ''),
    defaultUnit:
      props.category?.defaultUnit ?? ((isMaterial ? 'PIECE' : null) as MeasurementUnit | null),
    safetyNote: props.category?.safetyNote ?? '',
    sortOrder: props.category?.sortOrder ?? 500,
    isActive: props.category?.isActive ?? true,
  }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.categorySchema),
  submit: async (values) => {
    const input = values as CategoryInput;
    if (props.category) await api.admin.updateCategory(props.category.id, input);
    else await api.admin.createCategory(input);
  },
});

const groups = HELP_GROUPS.filter((group) => group !== 'MATERIAL').map((value) => ({
  value,
  label: HELP_GROUP_LABELS[value],
}));
const units = MEASUREMENT_UNITS.map((value) => ({ value, label: UNITS[value].label }));

function onSent(): void {
  notice.success('Kategorija je sačuvana.');
  emit('changed');
  isOpen.value = false;
}
</script>

<template>
  <UiDialog
    v-model="isOpen"
    :title="category ? 'Izmena kategorije' : isMaterial ? 'Nov materijal' : 'Nova usluga'"
    :dirty="form.isDirty.value"
  >
    <UiForm :form="form" class="space-y-6" @sent="onSent">
      <UiInput v-model="form.values.name" name="name" label="Naziv" :maxlength="80" />
      <UiSelect
        v-if="isMaterial"
        v-model="form.values.defaultUnit"
        name="defaultUnit"
        label="Uobičajena jedinica mere"
        hint="Porodica može da izabere i drugu."
        :options="units"
      />
      <UiSelect
        v-else
        v-model="form.values.group"
        name="group"
        label="Vrsta pomoći"
        placeholder="Izaberite"
        :options="groups"
      />
      <UiTextarea
        v-model="form.values.safetyNote"
        name="safetyNote"
        label="Upozorenje o bezbednosti"
        hint="Prikazuje se uz svaku potrebu iz ove kategorije. Na primer: „Radove sme da izvodi samo električar sa licencom.”"
        optional
        :rows="3"
        :maxlength="500"
      />
      <UiQuantity
        v-model="form.values.sortOrder"
        name="sortOrder"
        label="Redosled na spisku"
        hint="Manji broj je bliže vrhu."
      />
      <UiCheckbox
        v-model="form.values.isActive"
        name="isActive"
        label="Može da se izabere za nove potrebe"
        hint="Postojeće potrebe ostaju i kada ovo isključite."
      />
      <UiCaptcha />
      <UiButton type="submit" :loading="form.isSubmitting.value">Sačuvaj</UiButton>
    </UiForm>
  </UiDialog>
</template>
