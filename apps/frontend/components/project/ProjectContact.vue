<script setup lang="ts">
import { Clock } from '@lucide/vue';
import type { ProjectDetail } from '@obnovimo/shared';

const props = defineProps<{ project: ProjectDetail }>();
const isCompleted = computed(() => props.project.status === 'COMPLETED');
</script>

<template>
  <section
    id="kontakt"
    aria-labelledby="contact-title"
    class="border-ink rounded-surface border-2 bg-white p-5 sm:p-6"
  >
    <template v-if="project.contact.hasPublicPhone">
      <h2 id="contact-title" class="text-h3">
        {{ isCompleted ? 'Kontakt porodice' : 'Javite se porodici' }}
      </h2>
      <p class="mt-2 font-medium">{{ project.contact.displayName }}</p>
      <p v-if="project.contact.preferredHours" class="text-ink-soft mt-1 flex items-center gap-2">
        <Clock :size="18" class="shrink-0" aria-hidden="true" />
        Najbolje vreme: {{ project.contact.preferredHours }}
      </p>
      <ContactReveal :project="project" class="mt-5" />
      <p class="text-small text-ink-soft mt-4">
        Broj je objavljen uz saglasnost porodice, samo radi dogovora o pomoći.
        <template v-if="!isCompleted">
          Recite da zovete u vezi sa projektom na ovom sajtu i dogovorite se direktno.
        </template>
      </p>
    </template>

    <template v-else>
      <h2 id="contact-title" class="text-h3">Kontakt</h2>
      <p class="text-ink-soft mt-2">
        <template v-if="isCompleted">Obnova je završena i kontakt više nije objavljen.</template>
        <template v-else>
          Porodica nije objavila broj telefona. Kod stavke kojom možete da pomognete izaberite
          <strong class="text-ink font-semibold">Mogu da pomognem</strong> i ostavite svoj kontakt,
          a porodica će Vam se javiti.
        </template>
      </p>
    </template>
  </section>
</template>
