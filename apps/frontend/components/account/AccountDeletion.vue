<script setup lang="ts">
import { formatDate, pluralize, PLURALS, RETENTION_DAYS } from '@obnovimo/shared';

/** A copy of everything, and the way out. Both without having to ask anybody. */
const api = useApi();
const notice = useNotice();
const session = useSessionStore();
const { isRunning, run } = useAction();
const isDeleting = ref(false);
const waitingTime = pluralize(RETENTION_DAYS.leavingAccounts, PLURALS.day);

async function download(): Promise<void> {
  await run(async () => {
    const data = await api.users.exportData();
    const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `moji-podaci-${data.exportedAt.slice(0, 10)}.json`;
    link.click();
    // Safari reads the file only after this function has ended.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, 'Kopija Vaših podataka je preuzeta.');
}

const form = useForm({
  initial: () => ({ password: '' }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.requestDeletionSchema),
  submit: async ({ password }) => {
    session.set(await api.users.requestDeletion(password));
  },
});

function onSent(): void {
  form.reset();
  isDeleting.value = false;
  notice.success(
    'Vaši projekti i kontakt više nisu javni. Na vrhu stranice piše kada se nalog briše.',
  );
}
</script>

<template>
  <div class="space-y-8">
    <div>
      <h3 class="text-h4">Kopija podataka</h3>
      <p class="text-ink-soft mt-1">
        Sve što o Vama čuvamo: podaci o nalogu, projekti, ponude i primljena pomoć. Fajl može da se
        otvori u svakom programu za tekst.
      </p>
      <UiButton variant="secondary" class="mt-4" :loading="isRunning" @click="download"
        >Preuzmi podatke</UiButton
      >
    </div>

    <div v-if="!session.isAdmin">
      <h3 class="text-h4">Brisanje naloga</h3>
      <p v-if="session.user?.deletionScheduledFor" class="text-ink-soft mt-1">
        Nalog će biti obrisan {{ formatDate(session.user.deletionScheduledFor) }} Do tada brisanje
        možete da otkažete na vrhu ove stranice.
      </p>
      <template v-else>
        <p class="text-ink-soft mt-1">
          Projekti, fotografije i kontakt odmah nestaju sa sajta, a posle {{ waitingTime }} se
          trajno brišu. Do tada možete da se predomislite.
        </p>
        <UiButton variant="danger" class="mt-4" @click="isDeleting = true">Obriši nalog</UiButton>
      </template>
    </div>

    <UiDialog v-model="isDeleting" title="Obrisati nalog?">
      <ul class="list-disc space-y-2 pl-5">
        <li>Vaši projekti, fotografije i kontakt odmah prestaju da budu javni.</li>
        <li>Svi drugi uređaji se odjavljuju.</li>
        <li>Posle {{ waitingTime }} nalog i svi podaci se trajno brišu i ne mogu da se vrate.</li>
        <li>Pomoć koju ste dali drugima ostaje zabeležena kod njih, ali bez Vašeg imena.</li>
      </ul>
      <UiForm :form="form" class="mt-6 space-y-6" @sent="onSent">
        <UiPassword
          v-model="form.values.password"
          name="password"
          label="Potvrdite lozinkom"
          autocomplete="current-password"
        />
        <UiCaptcha />
        <div class="flex flex-col gap-3 sm:flex-row">
          <UiButton type="submit" variant="danger" :loading="form.isSubmitting.value"
            >Obriši nalog</UiButton
          >
          <UiButton variant="quiet" @click="isDeleting = false">Odustani</UiButton>
        </div>
      </UiForm>
    </UiDialog>
  </div>
</template>
