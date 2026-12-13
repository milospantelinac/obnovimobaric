<script setup lang="ts">
import { formatDate, formatPhone, isEditable } from '@obnovimo/shared';
import type { ProjectContactInput } from '@obnovimo/shared/schemas';

const api = useApi();
const notice = useNotice();
const { project } = useManagedProject();
const { isRunning, run } = useAction();

usePageSeo(() => ({ title: 'Javni kontakt', description: 'Javni kontakt.', noindex: true }));

// The number from the account is only a suggestion. Without it the form works just as well.
const { data: profile } = await useAsyncData('profile', () => api.users.me().catch(() => null));

/** The form is made anew whenever the saved contact changes, also when the number is withdrawn. */
const version = ref(0);

async function save(contact: ProjectContactInput): Promise<void> {
  project.value = await api.projects.updateContact(project.value.id, contact);
}
async function withdraw(): Promise<void> {
  const isDone = await run(async () => {
    project.value = await api.projects.withdrawPhone(project.value.id);
  }, 'Broj telefona više nije javan.');
  if (isDone) version.value += 1;
}
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Javni kontakt</h1>

    <div class="border-rule rounded-surface mt-6 max-w-(--container-form) border bg-white p-5">
      <template v-if="project.contact.isPublic && project.contact.phone">
        <p class="text-h3 figures font-bold">{{ formatPhone(project.contact.phone) }}</p>
        <p class="mt-1">
          Broj je javan na osnovu Vaše saglasnosti<template v-if="project.contact.consentedAt">
            od {{ formatDate(project.contact.consentedAt) }}</template
          ><template v-else>.</template>
        </p>
        <UiButton variant="danger" class="mt-4" :loading="isRunning" @click="withdraw"
          >Povuci broj telefona</UiButton
        >
        <p class="text-small text-ink-soft mt-3">
          Odmah nestaje sa sajta. Ne možemo da ga izbrišemo kod ljudi koji su ga već sačuvali.
        </p>
      </template>
      <template v-else>
        <p class="font-semibold">Broj telefona trenutno nije javan.</p>
        <p class="text-ink-soft mt-1">
          Ljudi mogu da Vam pošalju ponudu preko sajta, a Vi onda pozovete njih.
        </p>
      </template>
    </div>

    <ProjectContactForm
      v-if="isEditable(project.status)"
      :key="version"
      :contact="project.contact"
      :known-phone="profile?.phone ?? null"
      submit-label="Sačuvaj kontakt"
      :save="save"
      class="mt-10 max-w-(--container-form)"
      @saved="notice.success('Kontakt je sačuvan.')"
    />
  </div>
</template>
