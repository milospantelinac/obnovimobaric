<script setup lang="ts">
import type { OwnerProjectSummary } from '@obnovimo/shared';
import type { ProjectContactInput } from '@obnovimo/shared/schemas';
import { mayHaveSession } from '~/services/session';

const { initiative } = useAppConfig();
const api = useApi();
const session = useSessionStore();

usePageSeo({
  title: 'Prijavi štetu',
  description: `Oštećen je Vaš dom u ${initiative.place.locative}? Opišite štetu i napišite koji materijal i koje usluge su Vam potrebni. Besplatno je i traje desetak minuta.`,
});

const isChecking = ref(false);
const isLoaded = ref(false);
const projects = ref<OwnerProjectSummary[]>([]);
const phone = ref<string | null>(null);

/**
 * The server shows everybody the same page, with the form for a new account. Somebody who is signed
 * in gets the first step instead, and until we know who it is, nothing that could confuse them.
 */
const view = computed<'guest' | 'waiting' | 'admin' | 'family'>(() => {
  if (session.isAdmin) return 'admin';
  if (session.user) return isLoaded.value ? 'family' : 'waiting';
  return isChecking.value && !session.isKnown ? 'waiting' : 'guest';
});

const unfinished = computed(() =>
  projects.value.filter(({ status }) => ['DRAFT', 'CHANGES_REQUESTED'].includes(status)),
);
const startsAnother = ref(false);
const showsForm = computed(() => unfinished.value.length === 0 || startsAnother.value);

async function loadOwn(): Promise<void> {
  if (!session.user || session.isAdmin) return;
  // A new account confirms its address before the first step.
  if (!session.user.emailVerified) {
    await navigateTo(confirmAddressPage('/prijavi-stetu'));
    return;
  }
  // Both only make things easier. If they fail, a new application can still be started.
  const [own, profile] = await Promise.all([
    api.projects.mine().catch(() => []),
    api.users.me().catch(() => null),
  ]);
  projects.value = own;
  phone.value = profile?.phone ?? null;
  isLoaded.value = true;
}

onMounted(() => {
  isChecking.value = mayHaveSession();
  watch(() => session.user?.id, loadOwn, { immediate: true });
});

let createdId = '';
async function create(contact: ProjectContactInput): Promise<void> {
  const project = await api.projects.create({ contact });
  createdId = project.id;
  // The first project makes the account a family's account.
  await session.load().catch(() => undefined);
}

const STEPS = [
  { title: 'Kontakt', text: 'Ime i telefon. Sami birate da li broj sme da bude javan.' },
  { title: 'Šteta', text: 'Šta se dogodilo i šta je oštećeno, svojim rečima.' },
  { title: 'Fotografije', text: 'Nekoliko slika štete, pravo sa telefona. Mogu i kasnije.' },
  { title: 'Materijal', text: 'Šta Vam treba i koliko: crep, letve, prozori, cement…' },
  { title: 'Usluge', text: 'Majstori, prevoz, mehanizacija ili pomoć u raščišćavanju.' },
  { title: 'Pregled', text: 'Proverite šta će biti javno, pa pošaljite prijavu.' },
];
</script>

<template>
  <div>
    <SitePageHeader title="Prijavi štetu" :crumbs="[{ label: 'Prijavi štetu' }]">
      Opišite šta se dogodilo i šta Vam je potrebno. Ljudi koji mogu da pomognu javiće se direktno
      Vama.
    </SitePageHeader>

    <div class="shell pb-8"><SiteOfficialReport /></div>

    <div class="shell grid gap-x-16 gap-y-12 pb-16 lg:grid-cols-[minmax(0,1fr)_24rem] lg:pb-24">
      <div class="max-w-(--container-form)">
        <p v-if="view === 'waiting'" role="status" class="text-ink-soft py-8">Učitavanje…</p>

        <UiAlert v-else-if="view === 'admin'" tone="info" title="Prijavljeni ste kao administrator">
          <p>
            Administratori ne mogu da imaju svoje projekte, da niko ne bi odobravao sopstvenu
            prijavu. Porodica treba da otvori svoj nalog.
          </p>
          <UiButton to="/admin" variant="secondary" class="mt-4">Administracija</UiButton>
        </UiAlert>

        <template v-else-if="view === 'family'">
          <section v-if="unfinished.length > 0" aria-labelledby="unfinished-title" class="mb-12">
            <h2 id="unfinished-title" class="text-h2">Nastavite gde ste stali</h2>
            <ul class="border-ink mt-5 border-t-2">
              <OwnProjectRow v-for="project in unfinished" :key="project.id" :project="project" />
            </ul>
            <button
              v-if="!startsAnother"
              type="button"
              class="link mt-3 min-h-11"
              @click="startsAnother = true"
            >
              Prijavljujem štetu na drugom domu
            </button>
          </section>

          <section v-if="showsForm" aria-labelledby="contact-title">
            <WizardProgress step="kontakt" />
            <h2 id="contact-title" class="text-h2 mt-8">Ko prima pomoć?</h2>
            <p class="text-ink-soft mt-2 mb-7">
              Ime će videti ljudi koji žele da pomognu. Telefon samo ako to izričito dozvolite.
            </p>
            <ProjectContactForm
              :contact="null"
              :known-phone="phone"
              submit-label="Sačuvaj i nastavi"
              :save="create"
              @saved="navigateTo(`/prijavi-stetu/${createdId}/steta`)"
            />
          </section>
        </template>

        <section v-else aria-labelledby="account-title">
          <h2 id="account-title" class="text-h2">Prvo otvorite nalog</h2>
          <p class="text-ink-soft mt-2">
            Potreban je da biste kasnije dopunjavali spisak i potvrđivali šta je stiglo. Već imate
            nalog?
            <NuxtLink
              :to="{ path: '/prijava', query: { nastavi: '/prijavi-stetu' } }"
              class="link font-semibold"
              >Prijavite se</NuxtLink
            >.
          </p>
          <RegisterForm
            account-type="FAMILY"
            fixed-type
            submit-label="Otvori nalog i nastavi"
            class="mt-7"
          />
        </section>
      </div>

      <aside class="space-y-10">
        <section aria-labelledby="before-title">
          <h2 id="before-title" class="text-h3">Dobro je da znate</h2>
          <ul class="mt-3 list-disc space-y-2 pl-5">
            <li>Traje desetak minuta. Možete da zastanete i nastavite kasnije.</li>
            <li>Ništa nije javno dok prijavu ne pošaljete i dok je ne pregledamo.</li>
            <li>Ne tražimo lična dokumenta, JMBG ni broj računa.</li>
            <li>Platforma ne prikuplja i ne prosleđuje novac.</li>
            <li>Neko iz porodice ili komšija može da popuni prijavu umesto Vas.</li>
          </ul>
        </section>
        <section
          aria-labelledby="call-title"
          class="border-rule rounded-surface border bg-white p-5"
        >
          <h2 id="call-title" class="text-h3">Ne možete da popunite prijavu?</h2>
          <p class="mt-2">
            Pogledajte
            <NuxtLink to="/ko-nudi-pomoc" class="link font-semibold">ko nudi pomoć</NuxtLink>
            i pozovite. Za to Vam ne treba nalog.
          </p>
        </section>
        <section aria-labelledby="steps-title">
          <h2 id="steps-title" class="text-h3">Šest kratkih koraka</h2>
          <ol class="border-ink mt-4 border-t-2">
            <li
              v-for="(step, index) in STEPS"
              :key="step.title"
              class="border-rule flex gap-4 border-b py-3"
            >
              <span
                class="font-display text-forest figures w-5 shrink-0 font-extrabold"
                aria-hidden="true"
                >{{ index + 1 }}</span
              >
              <span>
                <span class="font-semibold">{{ step.title }}</span>
                <span class="text-ink-soft text-small block">{{ step.text }}</span>
              </span>
            </li>
          </ol>
        </section>
        <UiAlert tone="warning" title="Ako je kuća nestabilna">
          <p>
            Ne ulazite u nju da biste fotografisali štetu. Ako ste u opasnosti, pozovite
            <a href="tel:193" class="link">193</a>. Pročitajte i
            <NuxtLink to="/bezbednost" class="link">savete za bezbednost</NuxtLink>.
          </p>
        </UiAlert>
      </aside>
    </div>
  </div>
</template>
