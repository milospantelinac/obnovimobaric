<script setup lang="ts">
import { CONSENT_TYPE_LABELS, formatDate, type UserProfile } from '@obnovimo/shared';

const api = useApi();
const session = useSessionStore();
const devices = useTemplateRef<{ refresh: () => void }>('devices');

usePageSeo(() => ({
  title: 'Podešavanja naloga',
  description: 'Podaci, lozinka i privatnost.',
  noindex: true,
}));

const { data: profile, error, refresh } = await useAsyncData('account', () => api.users.me());

const { isRunning, run } = useAction();
function toggleReminders(): Promise<boolean> {
  const enabled = !profile.value?.remindersEnabled;
  return run(
    async () => {
      profile.value = await api.users.setReminders(enabled);
    },
    enabled ? 'Podsetnici su uključeni.' : 'Podsetnici su isključeni.',
  );
}

function onSaved(saved: UserProfile): void {
  profile.value = saved;
  if (session.user) session.set({ ...session.user, displayName: saved.displayName });
}

const sections = [
  { id: 'podaci', label: 'Vaši podaci' },
  { id: 'e-posta', label: 'E-pošta' },
  { id: 'lozinka', label: 'Lozinka' },
  { id: 'podsetnici', label: 'Podsetnici' },
  { id: 'uredjaji', label: 'Prijavljeni uređaji' },
  { id: 'saglasnosti', label: 'Saglasnosti' },
  { id: 'brisanje', label: 'Kopija i brisanje podataka' },
];
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Podešavanja naloga</h1>
    <UiRequest :pending="false" :error="error" class="mt-8" @retry="refresh()">
      <div v-if="profile" class="mt-8 grid gap-x-14 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="Na ovoj stranici" class="mb-10 hidden lg:block">
          <ul class="sticky top-8">
            <li v-for="{ id, label } in sections" :key="id">
              <a :href="`#${id}`" class="hover:text-forest flex min-h-11 items-center">{{
                label
              }}</a>
            </li>
          </ul>
        </nav>

        <div class="max-w-(--container-form) space-y-14">
          <section id="podaci" aria-labelledby="podaci-naslov">
            <h2 id="podaci-naslov" class="text-h3 mb-5">Vaši podaci</h2>
            <ProfileForm :profile="profile" @saved="onSaved" />
          </section>

          <section id="e-posta" aria-labelledby="e-posta-naslov">
            <h2 id="e-posta-naslov" class="text-h3">E-pošta</h2>
            <p class="mt-2 mb-5">
              Sadašnja adresa: <strong class="break-long">{{ session.user?.email }}</strong>
              <template v-if="session.user?.emailVerified"> (potvrđena)</template
              ><template v-else> (nije potvrđena)</template>
            </p>
            <EmailForm />
          </section>

          <section id="lozinka" aria-labelledby="lozinka-naslov">
            <h2 id="lozinka-naslov" class="text-h3 mb-5">Lozinka</h2>
            <PasswordForm @changed="devices?.refresh()" />
          </section>

          <section id="podsetnici" aria-labelledby="podsetnici-naslov">
            <h2 id="podsetnici-naslov" class="text-h3">Podsetnici</h2>
            <p class="mt-2">
              Povremeno Vas e-poštom podsetimo na ponude bez odgovora i pitamo da li je nešto
              stiglo. Trenutno su
              <strong>{{ profile.remindersEnabled ? 'uključeni' : 'isključeni' }}</strong>.
            </p>
            <p class="text-ink-soft mt-2">
              Poruke o novim ponudama, pregledu projekta i Vašem nalogu stižu u svakom slučaju.
            </p>
            <UiButton
              variant="secondary"
              class="mt-4"
              :loading="isRunning"
              @click="toggleReminders"
              >{{
                profile.remindersEnabled ? 'Isključi podsetnike' : 'Uključi podsetnike'
              }}</UiButton
            >
          </section>

          <section id="uredjaji" aria-labelledby="uredjaji-naslov">
            <h2 id="uredjaji-naslov" class="text-h3 mb-4">Prijavljeni uređaji</h2>
            <DeviceList ref="devices" />
          </section>

          <section id="saglasnosti" aria-labelledby="saglasnosti-naslov">
            <h2 id="saglasnosti-naslov" class="text-h3">Saglasnosti</h2>
            <p class="text-ink-soft mt-2">
              Šta ste i kada dozvolili. Javni broj telefona i prikaz projekta povlačite u samom
              projektu, a podatke o organizaciji u njenom profilu.
            </p>
            <ul class="border-ink mt-4 border-t-2">
              <li
                v-for="(consent, index) in profile.consents"
                :key="index"
                class="border-rule border-b py-3"
              >
                <p class="font-semibold">{{ CONSENT_TYPE_LABELS[consent.type] }}</p>
                <p v-if="consent.projectTitle">{{ consent.projectTitle }}</p>
                <p class="text-small text-ink-soft">
                  Data {{ formatDate(consent.grantedAt)
                  }}<template v-if="consent.withdrawnAt">
                    Povučena {{ formatDate(consent.withdrawnAt) }}</template
                  >
                </p>
              </li>
            </ul>
          </section>

          <section id="brisanje" aria-labelledby="brisanje-naslov">
            <h2 id="brisanje-naslov" class="text-h3 mb-5">Kopija i brisanje podataka</h2>
            <AccountDeletion />
          </section>
        </div>
      </div>
    </UiRequest>
  </div>
</template>
