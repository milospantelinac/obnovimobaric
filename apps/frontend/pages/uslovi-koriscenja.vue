<script setup lang="ts">
const { initiative } = useAppConfig();

usePageSeo({
  title: 'Uslovi korišćenja',
  description:
    'Pravila za porodice, donatore, volontere i organizacije: bez novca, istiniti podaci, bezbednost i poštovanje privatnosti.',
});
</script>

<template>
  <div>
    <SitePageHeader title="Uslovi korišćenja" :crumbs="[{ label: 'Uslovi korišćenja' }]">
      Kratka pravila koja čuvaju i porodice i one koji im pomažu.
    </SitePageHeader>

    <div class="shell">
      <SiteLegalNotice />

      <div class="prose mt-10">
        <h2>Šta je {{ initiative.name }}</h2>
        <p>
          Besplatna platforma na kojoj porodice objavljuju šta im je potrebno za obnovu doma, a
          drugi im nude materijal, rad, prevoz ili stručnu pomoć. Dogovor sklapaju porodica i onaj
          ko pomaže. Platforma nije strana u tom dogovoru i ne posreduje u njemu.
        </p>

        <h2>Bez novca</h2>
        <p>
          Preko platforme nije dozvoljeno tražiti, nuditi ni slati novac, objavljivati brojeve
          računa, linkove za uplatu ili podatke o karticama, niti uslovljavati pomoć bilo kakvom
          uplatom ili protivuslugom.
        </p>

        <h2>Nalog</h2>
        <ul>
          <li>Nalog otvara punoletna osoba, sa tačnom adresom e-pošte kojoj ima pristup.</li>
          <li>Lozinku ne delite ni sa kim. Za ono što se uradi sa Vašeg naloga odgovarate Vi.</li>
          <li>Pomoć možete da ponudite i bez naloga.</li>
        </ul>

        <h2>Ako tražite pomoć</h2>
        <ul>
          <li>
            Opišite stvarnu štetu i stvarne potrebe na objektu za koji imate pravo da tražite pomoć.
          </li>
          <li>Objavite samo fotografije koje smete da objavite.</li>
          <li>Pomoć potvrdite tek kada zaista stigne, i to u stvarnoj količini.</li>
          <li>Kada Vam nešto više nije potrebno, označite to, da bi pomoć otišla nekom drugom.</li>
        </ul>

        <h2>Ako nudite pomoć</h2>
        <ul>
          <li>Ponudite samo ono što zaista možete da date ili uradite.</li>
          <li>Tačno navedite stanje materijala i svoje kvalifikacije.</li>
          <li>Poslove za koje je potrebna dozvola ili licenca prihvatajte samo ako je imate.</li>
          <li>Kontakt porodice koristite isključivo za dogovor o pomoći.</li>
        </ul>

        <h2>Kompanije i organizacije</h2>
        <p>
          Profil organizacije služi da se zna ko je pomogao, a ne za oglašavanje. Naziv se uz
          potvrđenu pomoć navodi samo ako organizacija na to pristane.
        </p>

        <h2>Šta nije dozvoljeno</h2>
        <ul>
          <li>lažno predstavljanje i izmišljene potrebe ili ponude</li>
          <li>objavljivanje tuđih ličnih podataka, tačnih adresa i dokumenata</li>
          <li>uvredljiv, diskriminatorski ili uznemirujući sadržaj</li>
          <li>politička promocija i reklamiranje</li>
          <li>masovno prikupljanje brojeva telefona i drugih podataka sa sajta</li>
          <li>pozivanje na rad u objektima kojima pristup nije dozvoljen</li>
        </ul>

        <h2>Pregled i uklanjanje sadržaja</h2>
        <p>
          Projekat se pregleda pre prvog objavljivanja. Administrator može da zatraži ispravku,
          sakrije sadržaj ili obustavi nalog ako se ova pravila krše. Vlasnik projekta dobija
          obrazloženje i može da ispravi ono što je sporno.
        </p>

        <h2>Bezbednost i odgovornost</h2>
        <p>
          Objave nisu stručna procena oštećenja ni potvrda da je objekat bezbedan. Platforma ne
          proverava licence, ne nadzire radove i ne garantuje da će ponuđena pomoć stići. Pre
          početka radova pročitajte <NuxtLink to="/bezbednost">pravila bezbednosti</NuxtLink>.
        </p>

        <h2>Prestanak korišćenja</h2>
        <p>
          Projekat možete da sakrijete, a nalog da obrišete kad god želite, u podešavanjima naloga.
          Kako postupamo sa podacima piše u
          <NuxtLink to="/politika-privatnosti">politici privatnosti</NuxtLink>.
        </p>

        <h2>Merodavno pravo i izmene</h2>
        <p>
          Na korišćenje platforme primenjuje se pravo Republike Srbije. Ako ove uslove značajno
          promenimo, obavestićemo Vas na sajtu pre nego što izmene počnu da važe.
        </p>
      </div>
    </div>
  </div>
</template>
