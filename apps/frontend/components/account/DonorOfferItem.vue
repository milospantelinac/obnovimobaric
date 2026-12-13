<script setup lang="ts">
import { type DonorOffer, formatDate, formatQuantity, OPEN_OFFER_STATUSES } from '@obnovimo/shared';

/** An offer as the person who sent it sees it. */
const props = defineProps<{ offer: DonorOffer }>();
const emit = defineEmits<{ changed: [] }>();

const api = useApi();
const { isRunning, run } = useAction();
const isCancelling = ref(false);
const isOpen = computed(() =>
  (OPEN_OFFER_STATUSES as readonly string[]).includes(props.offer.status),
);
const amount = (quantity: number | null): string | null =>
  quantity !== null && props.offer.requirement.unit
    ? formatQuantity(quantity, props.offer.requirement.unit)
    : null;

async function cancel(): Promise<void> {
  const isDone = await run(() => api.offers.cancel(props.offer.id), 'Ponuda je otkazana.');
  if (!isDone) return;
  isCancelling.value = false;
  emit('changed');
}
</script>

<template>
  <li class="border-rule border-b py-5">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <OfferStatusTag :status="offer.status" />
      <span class="text-small text-ink-soft">{{ formatDate(offer.createdAt) }}</span>
    </div>
    <h3 class="text-h4 mt-2">{{ offer.requirement.title }}</h3>
    <p>
      <NuxtLink v-if="offer.project.slug" :to="`/projekti/${offer.project.slug}`" class="link">{{
        offer.project.title
      }}</NuxtLink>
      <template v-else>{{ offer.project.title }} (projekat više nije javan)</template>
    </p>
    <p class="user-text text-ink-soft mt-2 max-w-(--container-text)">
      <template v-if="amount(offer.quantity)">{{ amount(offer.quantity) }}. </template
      >{{ offer.description }}
    </p>
    <p v-if="offer.scheduledFor" class="mt-2">
      Dogovoreno: <strong>{{ offer.scheduledFor }}</strong>
    </p>
    <p v-if="offer.declineReason" class="user-text mt-2">
      Odgovor porodice: {{ offer.declineReason }}
    </p>
    <p v-if="amount(offer.confirmedQuantity)" class="mt-2 font-semibold">
      Porodica je potvrdila prijem: {{ amount(offer.confirmedQuantity) }}
    </p>
    <button v-if="isOpen" type="button" class="link mt-1 min-h-11" @click="isCancelling = true">
      Otkaži ponudu<span class="sr-only">: {{ offer.requirement.title }}</span>
    </button>

    <UiConfirm
      v-model="isCancelling"
      title="Otkazati ponudu?"
      confirm-label="Otkaži ponudu"
      :running="isRunning"
      @confirm="cancel"
    >
      <p class="font-semibold">{{ offer.requirement.title }}</p>
      <p v-if="offer.status !== 'SUBMITTED'">
        Porodica već računa na Vas, pa ćemo joj poslati poruku da ipak ne možete.
      </p>
    </UiConfirm>
  </li>
</template>
