<script setup lang="ts">
import { IMAGE_KIND_LABELS, IMAGE_KINDS, LIMITS, type OwnerImage } from '@obnovimo/shared';
import type { UpdateImageInput } from '@obnovimo/shared/schemas';

/** Words for a photograph, and its connection with a need or with the photograph taken before. */
const props = defineProps<{ image: OwnerImage }>();
const emit = defineEmits<{ close: [] }>();

const api = useApi();
const notice = useNotice();
const { project, reload } = useManagedProject();
const isOpen = ref(true);
watch(isOpen, () => emit('close'));

const form = useForm<UpdateImageInput>({
  initial: () => ({
    kind: props.image.kind,
    alt: props.image.alt,
    caption: props.image.caption ?? '',
    beforeImageId: props.image.beforeImageId ?? '',
    requirementId: props.image.requirementId ?? '',
  }),
  submit: async (values) => {
    await api.projects.updateImage(project.value.id, props.image.id, {
      ...values,
      beforeImageId: values.beforeImageId || null,
      requirementId: values.requirementId || null,
    });
    await reload();
  },
});

const kinds = IMAGE_KINDS.map((value) => ({ value, label: IMAGE_KIND_LABELS[value] }));
const needs = computed(() =>
  project.value.requirements
    .filter(({ status }) => status !== 'CANCELLED')
    .map(({ id, title }) => ({ value: id, label: title })),
);
const earlier = computed(() =>
  project.value.images.filter(({ id, kind }) => id !== props.image.id && kind === 'BEFORE'),
);

function onSent(): void {
  notice.success('Opis fotografije je sačuvan.');
  isOpen.value = false;
}
</script>

<template>
  <UiDialog v-model="isOpen" title="Opis fotografije" :dirty="form.isDirty.value">
    <PrivatePhoto :image="image" decorative class="max-h-64 w-auto" />
    <UiForm :form="form" class="mt-6 space-y-6" @sent="onSent">
      <UiChoices v-model="form.values.kind" name="kind" legend="Šta prikazuje?" :options="kinds" />
      <UiInput
        v-model="form.values.caption"
        name="caption"
        label="Tekst ispod fotografije"
        hint="Na primer: „Krov iznad dnevne sobe”."
        optional
        :maxlength="LIMITS.imageText.max"
      />
      <UiInput
        v-model="form.values.alt"
        name="alt"
        label="Šta se na njoj vidi?"
        hint="Ovo se čita ljudima koji ne vide fotografiju."
        optional
        :maxlength="LIMITS.imageText.max"
      />
      <UiSelect
        v-if="needs.length > 0"
        v-model="form.values.requirementId"
        name="requirementId"
        label="Na koju potrebu se odnosi?"
        hint="Prikazaće se pored nje, da bi ljudi videli o čemu se radi."
        optional
        placeholder="Ni na jednu posebno"
        :options="needs"
      />

      <fieldset v-if="form.values.kind !== 'BEFORE' && earlier.length > 0">
        <legend class="font-semibold">
          Isto mesto pre obnove
          <span class="text-ink-soft font-normal whitespace-nowrap">(nije obavezno)</span>
        </legend>
        <p class="text-small text-ink-soft mt-1">
          Ako izaberete fotografiju štete, prikazaćemo ih jednu pored druge.
        </p>
        <div class="mt-3 flex flex-wrap gap-3">
          <label
            class="border-field rounded-control has-checked:border-forest has-checked:bg-sage flex min-h-24 cursor-pointer items-center gap-2 border-2 bg-white px-4"
          >
            <input v-model="form.values.beforeImageId" type="radio" value="" class="tick" />
            Nema je
          </label>
          <label
            v-for="(photo, index) in earlier"
            :key="photo.id"
            class="border-field rounded-control has-checked:border-forest has-checked:bg-sage flex cursor-pointer items-center gap-2 border-2 bg-white p-2"
          >
            <input
              v-model="form.values.beforeImageId"
              type="radio"
              :value="photo.id"
              class="tick shrink-0"
            />
            <PrivatePhoto :image="photo" decorative class="h-20 w-28 object-cover" />
            <span class="sr-only">{{ photo.caption ?? photo.alt }} ({{ index + 1 }})</span>
          </label>
        </div>
      </fieldset>

      <UiCaptcha />
      <UiButton type="submit" :loading="form.isSubmitting.value">Sačuvaj</UiButton>
    </UiForm>
  </UiDialog>
</template>
