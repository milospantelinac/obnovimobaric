<script setup lang="ts">
import { canRecordContributions, type OwnerRequirement } from '@obnovimo/shared';

/** The message "Da li je nešto stiglo?" leads here: everything that is missing, and one button each. */
const { project } = useManagedProject();
const notice = useNotice();

usePageSeo(() => ({
  title: 'Da li je nešto stiglo?',
  description: 'Potvrda primljene pomoći.',
  noindex: true,
}));

const base = computed(() => `/nalog/projekti/${project.value.id}`);
const canConfirm = computed(() => canRecordContributions(project.value.status));
const missing = computed(() =>
  project.value.requirements.filter(
    ({ status }) => status === 'OPEN' || status === 'PARTIALLY_FULFILLED',
  ),
);
const confirming = shallowRef<OwnerRequirement | null>(null);

async function nothing(): Promise<void> {
  await navigateTo(base.value);
  notice.success('U redu. Vaš projekat ostaje na sajtu, a potrebe su i dalje javne.');
}
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Da li je nešto stiglo?</h1>
    <p class="text-lead text-ink-soft mt-3 max-w-(--container-text)">
      Označite šta je stiglo i oko čega ste se dogovorili. Tako drugi znaju šta Vam još nedostaje.
    </p>

    <UiEmpty v-if="!canConfirm" title="Projekat još nije objavljen" class="mt-8">
      <p>Pomoć možete da potvrdite kada projekat bude na sajtu.</p>
    </UiEmpty>
    <UiEmpty v-else-if="missing.length === 0" title="Ništa više ne nedostaje" class="mt-8">
      <p>
        Sve sa spiska je obezbeđeno. Ako je obnova gotova, možete da označite projekat kao završen.
      </p>
      <UiButton :to="base" variant="secondary">Pregled projekta</UiButton>
    </UiEmpty>
    <template v-else>
      <ul class="border-ink mt-8 border-t-2">
        <li v-for="need in missing" :key="need.id" class="border-rule border-b py-5">
          <ArrangementTag :need="need" class="mb-2" />
          <div class="flex flex-wrap items-baseline gap-x-3">
            <h2 class="text-h4">{{ need.title }}</h2>
            <p v-if="remainingText(need)" class="text-ink-soft figures">
              još {{ remainingText(need) }}
            </p>
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <UiButton variant="secondary" @click="confirming = need">
              {{ need.type === 'MATERIAL' ? 'Stiglo je' : 'Urađeno je'
              }}<span class="sr-only">: {{ need.title }}</span>
            </UiButton>
            <ArrangementButton :need="need" />
          </div>
        </li>
      </ul>
      <div class="mt-8">
        <UiButton variant="secondary" size="lg" @click="nothing">Ništa još nije stiglo</UiButton>
      </div>
    </template>

    <ContributionDialog
      v-if="confirming"
      :need="confirming"
      :has-offers="confirming.openOffers > 0 || confirming.arrangement !== 'NONE'"
      @close="confirming = null"
    />
  </div>
</template>
