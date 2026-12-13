<script setup lang="ts">
import { Building2, Clock, MapPin, UserRound } from '@lucide/vue';
import { PROVIDER_KIND_LABELS, type ProviderCard } from '@obnovimo/shared';

/** Somebody who offers material, work, knowledge or transport, with a button that calls them. */
defineProps<{ provider: ProviderCard }>();
const api = useApi();
</script>

<template>
  <li class="border-rule rounded-surface flex min-w-0 flex-col border bg-white p-5">
    <p class="text-small text-ink-soft flex items-center gap-2">
      <component
        :is="provider.kind === 'COMPANY' ? Building2 : UserRound"
        :size="18"
        class="shrink-0"
        aria-hidden="true"
      />
      {{ PROVIDER_KIND_LABELS[provider.kind] }}
    </p>
    <h3 class="text-h3 mt-1">{{ provider.name }}</h3>
    <HelpGroupTags :groups="provider.assistanceTypes" class="mt-3" />
    <p class="user-text mt-3">{{ provider.description }}</p>
    <ul class="text-small mt-3 mb-5 flex-1 space-y-1.5">
      <li class="flex gap-2">
        <MapPin :size="18" class="text-forest mt-0.5 shrink-0" aria-hidden="true" />
        <span class="min-w-0">{{ provider.area }}</span>
      </li>
      <li v-if="provider.contactHours" class="flex gap-2">
        <Clock :size="18" class="text-forest mt-0.5 shrink-0" aria-hidden="true" />
        <span class="min-w-0">Najbolje vreme: {{ provider.contactHours }}</span>
      </li>
    </ul>
    <PhoneReveal
      :contact-id="provider.id"
      label="Pozovi"
      :name="provider.name"
      :methods="provider.contactMethods"
      :load="() => api.providers.revealContact(provider.id)"
    />
    <NuxtLink
      :to="{ path: '/prijava-zloupotrebe', query: { ponuda: provider.id } }"
      class="link text-small mt-2 flex min-h-11 items-center self-start"
      >Prijavi problem<span class="sr-only">: {{ provider.name }}</span></NuxtLink
    >
  </li>
</template>
