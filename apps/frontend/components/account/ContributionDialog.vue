<script setup lang="ts">
import {
  formatQuantity,
  type MeasurementUnit,
  type OwnerOffer,
  type RequirementType,
  unitName,
} from '@obnovimo/shared';
import type { ConfirmContributionInput } from '@obnovimo/shared/schemas';

/**
 * "This has arrived." The only way in which a number on the site can grow, so it is the family that
 * says it, in its own words and for the amount that is really there.
 */
export interface ConfirmableNeed {
  id: string;
  title: string;
  type: RequirementType;
  unit: MeasurementUnit | null;
  remainingQuantity: number | null;
}

interface Values {
  quantity: number | null;
  completedScope: string;
  completesRequirement: 'yes' | 'no';
  offerId: string;
  donorLabel: string;
  note: string;
}

const props = defineProps<{
  need: ConfirmableNeed;
  /** Set when the dialog was opened from an offer. */
  offer?: OwnerOffer;
  /** Offers that could be behind this delivery. */
  hasOffers?: boolean;
}>();
const emit = defineEmits<{ close: []; saved: [] }>();

const api = useApi();
const notice = useNotice();
const { project, reload } = useManagedProject();
const isOpen = ref(true);
watch(isOpen, () => emit('close'));

const isMaterial = props.need.type === 'MATERIAL';

// One delivery for each opening of the dialog, however many times the button is pressed.
const idempotencyKey = randomId();

const form = useForm<Values>({
  initial: () => ({
    quantity: null,
    completedScope: '',
    completesRequirement: 'yes',
    offerId: props.offer?.id ?? '',
    donorLabel: props.offer?.organization?.name ?? props.offer?.donorName ?? '',
    note: '',
  }),
  schema: async () => {
    const { confirmContributionSchema } = await import('@obnovimo/shared/schemas');
    return {
      safeParse: (values: unknown) =>
        confirmContributionSchema.safeParse(toInput(values as Values)),
    };
  },
  submit: async (values) => {
    await api.requirements.confirm(props.need.id, toInput(values));
    await reload();
  },
});

function toInput(values: Values): ConfirmContributionInput {
  const common = {
    offerId: values.offerId || null,
    donorLabel: values.donorLabel,
    note: values.note,
    idempotencyKey,
  };
  return isMaterial
    ? { type: 'MATERIAL', quantity: values.quantity as number, ...common }
    : {
        type: 'SERVICE',
        completedScope: values.completedScope,
        completesRequirement: values.completesRequirement === 'yes',
        ...common,
      };
}

const offers = shallowRef<OwnerOffer[]>([]);
onMounted(async () => {
  if (!props.hasOffers || props.offer) return;
  // Without this list the delivery can still be confirmed, so a failure here isn't worth a message.
  const page = await api.projects.offers(project.value.id, 1).catch(() => null);
  offers.value = (page?.items ?? []).filter(
    ({ requirement, status }) =>
      requirement.id === props.need.id && ['SUBMITTED', 'ACCEPTED', 'SCHEDULED'].includes(status),
  );
});
const offerOptions = computed(() =>
  offers.value.map(({ id, donorName, quantity, requirement }) => ({
    value: id,
    label:
      quantity !== null && requirement.unit
        ? `${donorName}, ${formatQuantity(quantity, requirement.unit)}`
        : donorName,
  })),
);
watch(
  () => form.values.offerId,
  (id) => {
    const offer = offers.value.find((item) => item.id === id);
    if (offer) form.values.donorLabel = offer.organization?.name ?? offer.donorName;
  },
);

const remaining = computed(() =>
  props.need.unit && props.need.remainingQuantity !== null
    ? formatQuantity(props.need.remainingQuantity, props.need.unit)
    : null,
);

function onSent(): void {
  notice.success(
    isMaterial
      ? 'Prijem je potvrđen. Hvala što ste javili.'
      : 'Posao je potvrđen. Hvala što ste javili.',
  );
  emit('saved');
  isOpen.value = false;
}
</script>

<template>
  <UiDialog
    v-model="isOpen"
    :title="isMaterial ? 'Šta je stiglo?' : 'Šta je urađeno?'"
    :dirty="form.isDirty.value"
  >
    <div class="border-rule rounded-surface border bg-white p-4">
      <p class="font-semibold">{{ need.title }}</p>
      <p v-if="remaining" class="text-ink-soft">Još je potrebno: {{ remaining }}</p>
      <p v-if="offer" class="text-ink-soft">Ponuda: {{ offer.donorName }}</p>
    </div>

    <UiForm :form="form" class="mt-6 space-y-6" @sent="onSent">
      <UiQuantity
        v-if="isMaterial && need.unit"
        v-model="form.values.quantity"
        name="quantity"
        label="Koliko je stiglo?"
        hint="Upišite samo ono što je zaista kod Vas."
        :suffix="unitName(form.values.quantity || 0, need.unit)"
      >
        <button
          v-if="need.remainingQuantity"
          type="button"
          class="link min-h-11 px-1 font-semibold"
          @click="form.values.quantity = need.remainingQuantity"
        >
          Sve je stiglo
        </button>
      </UiQuantity>
      <template v-if="!isMaterial">
        <UiInput
          v-model="form.values.completedScope"
          name="completedScope"
          label="Šta je tačno urađeno?"
          hint="Ovo će videti svi na stranici projekta. Na primer: „Postavljen nov crep na celom krovu”."
          :maxlength="200"
        />
        <UiChoices
          v-model="form.values.completesRequirement"
          name="completesRequirement"
          legend="Da li je posao završen?"
          :options="[
            { value: 'yes', label: 'Da, sve je gotovo' },
            { value: 'no', label: 'Ne, urađen je samo deo' },
          ]"
        />
      </template>

      <UiSelect
        v-if="offerOptions.length > 0"
        v-model="form.values.offerId"
        name="offerId"
        label="Da li je to neka od ponuda sa sajta?"
        optional
        placeholder="Ne, pomoć je stigla drugačije"
        :options="offerOptions"
      />
      <UiInput
        v-model="form.values.donorLabel"
        name="donorLabel"
        label="Ko je pomogao?"
        hint="Za Vašu evidenciju. Ne prikazuje se na sajtu."
        optional
        :maxlength="120"
      />
      <UiTextarea
        v-model="form.values.note"
        name="note"
        label="Vaša beleška"
        hint="Ne prikazuje se na sajtu."
        optional
        :rows="2"
        :maxlength="500"
      />
      <UiCaptcha />
      <UiButton
        type="submit"
        size="lg"
        class="w-full sm:w-auto"
        :loading="form.isSubmitting.value"
        >{{ isMaterial ? 'Potvrdi prijem' : 'Potvrdi' }}</UiButton
      >
    </UiForm>
  </UiDialog>
</template>
