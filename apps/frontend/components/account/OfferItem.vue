<script setup lang="ts">
import { Mail, Phone } from '@lucide/vue';
import {
  availableOfferResponses,
  canRecordContributions,
  formatDate,
  formatQuantity,
  type OwnerOffer,
} from '@obnovimo/shared';

/** One offer, with everything the family needs to call back and agree. */
const props = defineProps<{ offer: OwnerOffer }>();
const emit = defineEmits<{ changed: [offer: OwnerOffer]; confirmed: [] }>();

const api = useApi();
const { project } = useManagedProject();
const { isRunning, run } = useAction();

const responses = computed(() => availableOfferResponses(props.offer.status));
const isOpen = computed(() => responses.value.length > 0);
const canConfirm = computed(() => isOpen.value && canRecordContributions(project.value.status));
const quantity = computed(() =>
  props.offer.quantity !== null && props.offer.requirement.unit
    ? formatQuantity(props.offer.quantity, props.offer.requirement.unit)
    : null,
);

const isScheduling = ref(false);
const isDeclining = ref(false);
const isConfirming = ref(false);

/** Nobody is written to if they left only a phone number. Then the family has to call. */
const toldBy = computed(() =>
  props.offer.donorEmail
    ? 'Poslali smo im poruku e-poštom.'
    : 'Pozovite ih, jer nisu ostavili e-poštu.',
);

async function accept(): Promise<void> {
  await run(async () => {
    emit('changed', await api.offers.respond(props.offer.id, { action: 'ACCEPT' }));
  }, `Ponuda je prihvaćena. ${toldBy.value}`);
}
async function schedule(scheduledFor: string): Promise<void> {
  emit('changed', await api.offers.respond(props.offer.id, { action: 'SCHEDULE', scheduledFor }));
}
async function decline(reason: string): Promise<void> {
  emit('changed', await api.offers.respond(props.offer.id, { action: 'DECLINE', reason }));
}
</script>

<template>
  <li class="border-rule border-b py-6">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <OfferStatusTag :status="offer.status" received />
      <span class="text-small text-ink-soft">{{ formatDate(offer.createdAt) }}</span>
    </div>
    <h2 class="text-h3 mt-2">{{ offer.donorName }}</h2>
    <p v-if="offer.organization && offer.organization.name !== offer.donorName">
      {{ offer.organization.name }}
    </p>
    <p class="mt-1">
      <span class="text-ink-soft">Za:</span>
      {{ offer.requirement.title
      }}<template v-if="quantity"
        >, <strong>{{ quantity }}</strong></template
      >
    </p>

    <p class="user-text mt-3 max-w-(--container-text)">{{ offer.description }}</p>
    <p v-if="offer.message" class="user-text mt-2 max-w-(--container-text)">{{ offer.message }}</p>
    <dl class="mt-3 space-y-1">
      <div v-if="offer.availability" class="flex flex-wrap gap-x-2">
        <dt class="text-ink-soft">Kada može:</dt>
        <dd>{{ offer.availability }}</dd>
      </div>
      <div v-if="offer.scheduledFor" class="flex flex-wrap gap-x-2">
        <dt class="text-ink-soft">Dogovoreno:</dt>
        <dd class="font-semibold">{{ offer.scheduledFor }}</dd>
      </div>
      <div v-if="offer.declineReason" class="flex flex-wrap gap-x-2">
        <dt class="text-ink-soft">Vaš odgovor:</dt>
        <dd>{{ offer.declineReason }}</dd>
      </div>
    </dl>

    <div v-if="isOpen" class="mt-4 flex flex-wrap gap-3">
      <UiButton v-if="offer.donorPhone" :href="`tel:${offer.donorPhone}`">
        <template #icon><Phone :size="20" aria-hidden="true" /></template>
        <span class="sr-only">Pozovite: {{ offer.donorName }}, </span>{{ offer.donorPhoneDisplay }}
      </UiButton>
      <UiButton v-if="offer.donorEmail" variant="secondary" :href="`mailto:${offer.donorEmail}`">
        <template #icon><Mail :size="20" aria-hidden="true" /></template>
        <span class="break-long">{{ offer.donorEmail }}</span>
      </UiButton>
    </div>

    <div v-if="isOpen" class="mt-3 flex flex-wrap gap-x-6">
      <button
        v-if="responses.includes('ACCEPT')"
        type="button"
        class="link min-h-11 font-semibold"
        :disabled="isRunning"
        @click="accept"
      >
        Prihvatam<span class="sr-only"> ponudu: {{ offer.donorName }}</span>
      </button>
      <button type="button" class="link min-h-11" @click="isScheduling = true">
        {{ offer.scheduledFor ? 'Promeni termin' : 'Upiši dogovoren termin'
        }}<span class="sr-only">: {{ offer.donorName }}</span>
      </button>
      <button
        v-if="canConfirm"
        type="button"
        class="link min-h-11 font-semibold"
        @click="isConfirming = true"
      >
        Pomoć je stigla<span class="sr-only">: {{ offer.donorName }}</span>
      </button>
      <button type="button" class="link min-h-11" @click="isDeclining = true">
        Ne prihvatam<span class="sr-only"> ponudu: {{ offer.donorName }}</span>
      </button>
    </div>

    <UiReason
      v-if="isScheduling"
      title="Dogovoren termin"
      label="Kada dolaze ili kada stiže?"
      hint="Na primer: subota u 10 časova."
      confirm-label="Sačuvaj termin"
      field="scheduledFor"
      :maxlength="120"
      :initial="offer.scheduledFor ?? ''"
      :action="schedule"
      :done="`Termin je zabeležen. ${toldBy}`"
      @close="isScheduling = false"
    />
    <UiReason
      v-if="isDeclining"
      title="Ne prihvatate ovu ponudu?"
      label="Poruka"
      hint="Na primer: u međuvremenu smo već dobili prozore. Hvala Vam!"
      confirm-label="Ne prihvatam"
      optional
      :maxlength="500"
      :action="decline"
      :done="`Ponuda je zatvorena. ${toldBy}`"
      @close="isDeclining = false"
    />
    <ContributionDialog
      v-if="isConfirming"
      :need="{ ...offer.requirement, remainingQuantity: offer.remainingQuantity }"
      :offer="offer"
      @saved="emit('confirmed')"
      @close="isConfirming = false"
    />
  </li>
</template>
