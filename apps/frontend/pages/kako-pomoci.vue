<script setup lang="ts">
const { initiative } = useAppConfig();

const STEPS = [
  {
    title: 'Pronađite kome možete da pomognete',
    text: 'Krenite od porodice ili od onoga što imate: materijala, zanata, vozila ili slobodnog dana.',
  },
  {
    title: 'Javite se porodici',
    text: 'Pozovite broj na stranici projekta. Ako broj nije objavljen ili Vam je lakše da pišete, kod stavke izaberite „Mogu da pomognem” i ostavite ponudu. Nalog nije potreban.',
  },
  {
    title: 'Dogovorite se',
    text: 'Proverite mere, količinu i stanje materijala, ko organizuje prevoz i kada neko može da Vas dočeka. Tačnu adresu porodica daje lično, tek tada.',
  },
  {
    title: 'Predajte materijal ili obavite posao',
    text: 'Možete da obezbedite i samo deo onoga što nedostaje. Više ljudi često zajedno pokrije jednu stavku.',
  },
  {
    title: 'Porodica potvrđuje da je pomoć stigla',
    text: 'Tek tada se potreba na sajtu označava kao obezbeđena. Ponuda ili dogovor sami po sebi ne menjaju brojke.',
  },
] as const;

const PREPARE = [
  {
    title: 'Ako nudite materijal',
    items: [
      'šta je i koliko ga ima',
      'dimenzije, boja i tip',
      'da li je nov ili polovan i u kakvom je stanju',
      'gde se nalazi i možete li da ga dovezete',
    ],
  },
  {
    title: 'Ako nudite rad',
    items: [
      'koji posao umete da radite',
      'kada možete i koliko dana',
      'da li dolazite sami ili sa ekipom',
      'šta imate od alata, a šta treba obezbediti',
    ],
  },
  {
    title: 'Ako nudite vozilo ili mašinu',
    items: [
      'nosivost i dužina tovarnog prostora',
      'da li možete da pomognete oko utovara',
      'da li mašina može da priđe kući',
      'ko rukuje mašinom i da li ima dozvolu',
    ],
  },
] as const;

usePageSeo({
  title: 'Kako pomoći',
  description: `Kako da donirate građevinski materijal, rad, prevoz ili stručnu pomoć porodicama u ${initiative.place.locative}: pet koraka i šta da pripremite pre poziva.`,
});
</script>

<template>
  <div>
    <SitePageHeader title="Kako pomoći?" :crumbs="[{ label: 'Kako pomoći?' }]">
      Pomoć ide direktno od Vas do porodice. Bez posrednika i bez novca.
    </SitePageHeader>

    <div class="shell">
      <SiteSteps :steps="STEPS" :heading-level="2">
        <template #step-1>
          <p class="mt-2 flex flex-wrap gap-x-6">
            <NuxtLink to="/projekti" class="link py-2 font-semibold">Projekti obnove</NuxtLink>
            <NuxtLink to="/materijal" class="link py-2 font-semibold">Potreban materijal</NuxtLink>
            <NuxtLink to="/usluge" class="link py-2 font-semibold">Potrebne usluge</NuxtLink>
          </p>
        </template>
      </SiteSteps>
    </div>

    <div class="shell pt-10">
      <UiAlert title="Možete i da se upišete na spisak">
        <p>
          Nemaju sve porodice svoj projekat na sajtu. Ako nudite materijal, rad, znanje ili prevoz,
          upišite se na spisak <NuxtLink to="/ko-nudi-pomoc" class="link">ko nudi pomoć</NuxtLink>,
          pa će zvati one Vas.
        </p>
        <UiButton to="/registracija?vrsta=ponuda" variant="secondary" class="mt-4"
          >Ponudite pomoć</UiButton
        >
      </UiAlert>
    </div>

    <SiteSection title="Šta da pripremite pre poziva">
      <template #intro
        >Razgovor će biti kraći, a porodica će odmah znati da li joj odgovara.</template
      >
      <div class="grid gap-x-12 gap-y-9 md:grid-cols-3">
        <div v-for="group in PREPARE" :key="group.title">
          <h3 class="text-h3">{{ group.title }}</h3>
          <ul class="border-ink mt-3 border-t">
            <li v-for="item in group.items" :key="item" class="border-rule border-b py-2.5">
              {{ item }}
            </li>
          </ul>
        </div>
      </div>
    </SiteSection>

    <div class="shell grid gap-x-16 gap-y-12 py-12 lg:grid-cols-2 lg:py-16">
      <section aria-labelledby="used-title" class="prose">
        <h2 id="used-title" class="text-h2">Polovan materijal</h2>
        <p>
          Ispravan polovan materijal je dobrodošao kod porodica koje su to navele. Uz svaku stavku
          piše da li može i polovan ili samo nov.
        </p>
        <p>
          Nemojte nuditi napuklo staklo, vlažnu izolaciju, instalacije nepoznatog porekla ni stare
          azbestne ploče („salonit”). One mogu da naprave više štete nego koristi.
        </p>
      </section>
      <section aria-labelledby="company-title" class="prose">
        <h2 id="company-title" class="text-h2">Za kompanije i organizacije</h2>
        <p>
          Otvorite nalog organizacije, pa nudite pomoć u njeno ime. Kada porodica potvrdi da je
          pomoć stigla, možemo da navedemo ko je pomogao, ali samo ako na to pristanete.
        </p>
        <p>
          Ovo nije prostor za oglašavanje. Nema rang-lista ni istaknutih mesta, a organizacije su
          poređane po abecedi.
        </p>
        <p>
          Na <NuxtLink to="/spisak-za-firme">spisku za firme</NuxtLink> je sve što nedostaje, po
          vrsti ili po kući. Možete da ga preuzmete za Excel i da jednom ponudom preuzmete više
          kuća.
        </p>
        <p>
          <NuxtLink to="/registracija?vrsta=organizacija">Otvorite nalog organizacije</NuxtLink>
        </p>
      </section>
    </div>

    <section aria-labelledby="rules-title" class="shell">
      <div class="border-ink border-2 bg-white p-6 sm:p-10">
        <h2 id="rules-title" class="text-h2">Dva pravila koja štite sve</h2>
        <div class="mt-5 grid gap-x-16 gap-y-6 md:grid-cols-2">
          <p>
            <strong class="font-semibold">Novac se ne šalje i ne traži.</strong> Platforma ne
            prikuplja uplate i ne objavljuje brojeve računa. Ako Vam neko traži novac,
            <NuxtLink to="/prijava-zloupotrebe" class="link">prijavite nam to</NuxtLink>.
          </p>
          <p>
            <strong class="font-semibold">Bezbednost je važnija od brzine.</strong> Ne ulazite u
            oštećen objekat dok nadležni ne dozvole pristup, a opasne poslove prepustite
            kvalifikovanim ljudima.
            <NuxtLink to="/bezbednost" class="link">Pravila bezbednosti</NuxtLink>.
          </p>
        </div>
      </div>
    </section>
  </div>
</template>
