<script setup lang="ts">
import { Phone } from '@lucide/vue';

const EMERGENCY = [
  { number: '193', label: 'Vatrogasci i spasioci' },
  { number: '194', label: 'Hitna pomoć' },
  { number: '192', label: 'Policija' },
] as const;

const DANGER_SIGNS = [
  'nove ili sve šire pukotine u zidovima',
  'zid ili dimnjak koji se naginje',
  'ulegnuta tavanica ili krov',
  'vrata i prozori koji odjednom ne mogu da se otvore',
  'miris gasa',
  'mokri zidovi oko utičnica, prekidača ili razvodne table',
  'pucketanje ili krckanje konstrukcije',
];

const QUALIFIED = [
  { work: 'Procena konstrukcije', who: 'građevinski inženjer sa odgovarajućom licencom' },
  { work: 'Rušenje i ojačavanje nosećih zidova', who: 'izvođač, po uputstvu inženjera' },
  { work: 'Električne instalacije', who: 'kvalifikovan električar' },
  { work: 'Gas i kotlovi', who: 'ovlašćeni serviser' },
  { work: 'Rad na krovu i na visini', who: 'iskusan majstor sa opremom za zaštitu od pada' },
  { work: 'Dizalice, bageri i druge mašine', who: 'obučen rukovalac sa dozvolom' },
  { work: 'Uklanjanje azbestnih ploča', who: 'ovlašćena firma' },
];

const VOLUNTEERS = [
  'Dolazite samo po dogovoru sa porodicom i tek kada je potvrđeno da je pristup bezbedan.',
  'Ne ulazite iza traka i ograda i ne ometajte vatrogasce, policiju i ekipe na terenu.',
  'Nosite čvrstu obuću, rukavice, zaštitne naočare i masku za prašinu. Ispod krova i skele nosite kacigu.',
  'Ne radite sami i recite nekome gde ste i kada se vraćate.',
  'Ako Vam neko kaže da stanete, stanite, čak i kada posao izgleda skoro gotovo.',
];

const SCAMS = [
  'Niko od porodica i niko iz inicijative neće Vam tražiti uplatu, broj kartice ni kod iz SMS poruke.',
  'Lozinku ne tražimo telefonom, porukom ni e-poštom.',
  'Porodice: ne šaljite nikome sliku lične karte, broj računa ni dokumenta o vlasništvu.',
  'Za prvi susret dogovorite se po danu i neka bude još neko sa Vama.',
];

usePageSeo({
  title: 'Bezbednost pre svega',
  description:
    'Kada ne ulaziti u oštećen objekat, koje poslove rade samo kvalifikovani ljudi, šta treba da znaju volonteri i kako da se zaštitite od prevare.',
});
</script>

<template>
  <div>
    <SitePageHeader title="Bezbednost pre svega" :crumbs="[{ label: 'Bezbednost' }]">
      Nijedan prozor i nijedan crep nisu važniji od nečijeg zdravlja.
    </SitePageHeader>

    <div class="shell">
      <UiAlert tone="warning" title="Ne ulazite dok ne dobijete dozvolu">
        <p>
          U oštećen objekat ne ulazite dok nadležne službe ili građevinski inženjer ne potvrde da je
          pristup bezbedan. Isto važi i za dvorište pored objekta koji može da se uruši.
        </p>
      </UiAlert>

      <section aria-labelledby="emergency-title" class="mt-10">
        <h2 id="emergency-title" class="text-h2">Ako postoji neposredna opasnost</h2>
        <ul class="mt-5 grid gap-3 sm:grid-cols-3">
          <li v-for="service in EMERGENCY" :key="service.number">
            <a
              :href="`tel:${service.number}`"
              class="border-ink rounded-surface hover:bg-sage flex items-center gap-4 border-2 bg-white px-5 py-4"
            >
              <Phone :size="24" class="text-forest shrink-0" aria-hidden="true" />
              <span>
                <span class="font-display figures text-h2 block leading-none font-extrabold">{{
                  service.number
                }}</span>
                <span class="mt-1 block">{{ service.label }}</span>
              </span>
            </a>
          </li>
        </ul>
        <p class="mt-5 max-w-(--container-text)">
          <strong class="font-semibold">Osećate miris gasa?</strong> Ne palite svetlo, upaljač ni
          telefon u prostoriji. Izađite, upozorite ostale i pozovite 193 sa bezbednog mesta.
        </p>
      </section>
    </div>

    <div class="shell grid gap-x-16 gap-y-14 pt-14 lg:grid-cols-2 lg:pt-20">
      <section aria-labelledby="signs-title">
        <h2 id="signs-title" class="text-h2">Znaci opasnosti</h2>
        <p class="text-ink-soft mt-3">
          Ako primetite nešto od ovoga, izađite i sačekajte stručno lice.
        </p>
        <ul class="border-ink mt-5 border-t-2">
          <li v-for="sign in DANGER_SIGNS" :key="sign" class="border-rule border-b py-3">
            {{ sign }}
          </li>
        </ul>
      </section>

      <section aria-labelledby="qualified-title">
        <h2 id="qualified-title" class="text-h2">Ko šta sme da radi</h2>
        <p class="text-ink-soft mt-3">
          Dobra volja ne zamenjuje obuku. Ove poslove ne rade volonteri bez kvalifikacija.
        </p>
        <dl class="border-ink mt-5 border-t-2">
          <div v-for="item in QUALIFIED" :key="item.work" class="border-rule border-b py-3">
            <dt class="font-semibold">{{ item.work }}</dt>
            <dd class="text-ink-soft">{{ item.who }}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="volunteers-title">
        <h2 id="volunteers-title" class="text-h2">Za volontere</h2>
        <ul class="border-ink mt-5 border-t-2">
          <li v-for="rule in VOLUNTEERS" :key="rule" class="border-rule border-b py-3">
            {{ rule }}
          </li>
        </ul>
      </section>

      <section aria-labelledby="scams-title">
        <h2 id="scams-title" class="text-h2">Zaštitite se od prevare</h2>
        <ul class="border-ink mt-5 border-t-2">
          <li v-for="rule in SCAMS" :key="rule" class="border-rule border-b py-3">{{ rule }}</li>
        </ul>
        <UiButton to="/prijava-zloupotrebe" variant="secondary" class="mt-6"
          >Prijavi sumnjivu poruku ili projekat</UiButton
        >
      </section>
    </div>

    <section aria-labelledby="limits-title" class="shell pt-14 lg:pt-20">
      <div class="prose">
        <h2 id="limits-title" class="text-h2">Šta platforma ne može da garantuje</h2>
        <p>
          Objave na ovom sajtu nisu stručna procena. Platforma ne izdaje potvrde o bezbednosti
          objekata, ne proverava licence majstora i ne organizuje radove. Oznaka „hitno” znači da je
          porodici pomoć potrebna brzo, a ne da je objekat pregledan.
        </p>
      </div>
    </section>
  </div>
</template>
