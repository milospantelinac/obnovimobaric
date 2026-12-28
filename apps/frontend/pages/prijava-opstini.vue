<script setup lang="ts">
import { Clock, ExternalLink, FileText, MapPin, Phone } from '@lucide/vue';
import { formatDate } from '@obnovimo/shared';

const { report, deadline, isOpen } = useOfficialReport();
const { initiative } = useAppConfig();

usePageSeo({
  title: 'Zvanična prijava štete opštini',
  description: `Gde i do kada se opštini prijavljuje šteta od eksplozije u ${initiative.place.locative}: adrese, radno vreme, telefoni i obrazac za Obrenovac i Čukaricu.`,
});

const PREPARE = [
  'Popunjen propisani obrazac, poseban za svaki oštećen objekat.',
  'Očitana lična karta. Ako nema čip, fotokopija.',
  'Fotografije oštećenja.',
  'Overeno punomoćje, ako prijavu ne podnosi vlasnik ni član njegovog domaćinstva.',
];
</script>

<template>
  <div>
    <SitePageHeader
      title="Zvanična prijava štete"
      :crumbs="[{ label: 'Zvanična prijava štete opštini' }]"
    >
      <template v-if="isOpen">
        Štetu na kući ili stanu treba prijaviti i opštini, najkasnije
        <strong class="text-ink">{{ deadline }}</strong>
      </template>
      <template v-else>Rok za prijavu štete opštini istekao je {{ deadline }}</template>
    </SitePageHeader>

    <div class="shell space-y-12">
      <UiAlert tone="warning" title="Prijava na ovom sajtu nije zvanična prijava">
        <p class="max-w-(--container-text)">
          Preko ovog sajta porodice traže pomoć ljudi: materijal i rad. O pomoći države odlučuju
          nadležni, na osnovu prijave podnete opštini. Mi Vašu prijavu ne prosleđujemo opštini, niti
          opština svoje šalje nama. Možete da podnesete obe.
        </p>
      </UiAlert>

      <section aria-labelledby="where-title">
        <h2 id="where-title" class="text-h2">Gde se prijavljuje</h2>
        <ul class="mt-6 grid gap-5 lg:grid-cols-2">
          <li
            v-for="place in report.municipalities"
            :key="place.name"
            class="border-rule rounded-surface border bg-white p-5 sm:p-7"
          >
            <h3 class="text-h3">Opština {{ place.name }}</h3>
            <p class="text-ink-soft mt-1">{{ place.area }}</p>
            <ul class="mt-4 space-y-3">
              <li class="flex gap-3">
                <MapPin :size="20" class="text-forest mt-1 shrink-0" aria-hidden="true" />
                {{ place.address }}
              </li>
              <li class="flex gap-3">
                <Clock :size="20" class="text-forest mt-1 shrink-0" aria-hidden="true" />
                {{ place.hours }}
              </li>
              <li class="flex gap-3">
                <Phone :size="20" class="text-forest mt-1 shrink-0" aria-hidden="true" />
                <span>
                  <template v-for="(phone, index) in place.phones" :key="phone.number"
                    ><template v-if="index > 0">, </template
                    ><a :href="`tel:${phone.number}`" class="link figures inline-block">{{
                      phone.label
                    }}</a></template
                  >
                  <span class="text-ink-soft"> ({{ place.phoneHours }})</span>
                </span>
              </li>
            </ul>
            <p class="border-rule mt-5 border-t pt-4">{{ place.note }}</p>
          </li>
        </ul>
      </section>

      <div class="grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <section aria-labelledby="prepare-title">
          <h2 id="prepare-title" class="text-h2">Šta je potrebno</h2>
          <ul class="border-ink mt-5 border-t-2">
            <li v-for="item in PREPARE" :key="item" class="border-rule border-b py-3">
              {{ item }}
            </li>
          </ul>
          <UiButton :href="report.formUrl" variant="secondary" class="mt-5">
            <template #icon><FileText :size="20" aria-hidden="true" /></template>
            Preuzmi obrazac (Word)
          </UiButton>
          <p class="text-small text-ink-soft mt-2">
            Obrazac je sa sajta Grada Beograda. Odštampan se dobija u holu zgrade opštine Obrenovac
            i na šalteru pisarnice opštine Čukarica.
          </p>
        </section>

        <section aria-labelledby="know-title">
          <h2 id="know-title" class="text-h2">Dobro je da znate</h2>
          <ul class="mt-5 list-disc space-y-3 pl-5">
            <li>Prijave posle roka i prijave bez propisanog obrasca komisija neće razmatrati.</li>
            <li>Opština Obrenovac poziva da se prijavi i manja šteta, na primer napukao prozor.</li>
            <li>
              Fotografišite štetu pre popravke. Ako ste već nešto popravili, sačuvajte fotografije i
              račune.
            </li>
          </ul>
        </section>
      </div>

      <section aria-labelledby="sources-title" class="border-rule border-t pt-8">
        <h2 id="sources-title" class="text-h3">Zvanični izvori</h2>
        <p class="text-ink-soft mt-2 max-w-(--container-text)">
          Podatke smo proverili {{ formatDate(report.checkedAt) }} Mi nismo državna ustanova i ne
          odlučujemo o prijavama. Ako se nešto razlikuje, važi ono što piše na sajtu opštine.
        </p>
        <ul class="mt-3">
          <li v-for="source in report.sources" :key="source.url">
            <a
              :href="source.url"
              target="_blank"
              rel="noopener"
              class="link inline-flex min-h-11 items-center gap-2"
            >
              <ExternalLink :size="18" class="shrink-0" aria-hidden="true" />
              <span
                >{{ source.label }}<span class="sr-only"> (otvara se u novoj kartici)</span></span
              >
            </a>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
