<script setup lang="ts">
import { pluralize, PLURALS, RETENTION_DAYS as KEPT } from '@obnovimo/shared';

const { contactEmail, operatorName } = useRuntimeConfig().public;
const days = (count: number) => pluralize(count, PLURALS.day);

const RETENTION = [
  { what: 'Nalog i projekti', how: 'dok ih ne obrišete' },
  {
    what: 'Posle zahteva za brisanje naloga',
    how: `${days(KEPT.leavingAccounts)}, da biste mogli da se predomislite, a zatim se sve trajno briše`,
  },
  {
    what: 'Ime, kontakt i poruka iz ponude',
    how: `${days(KEPT.closedOffers)} pošto je ponuda zatvorena, a ako se na njoj ništa ne dešava, najduže ${days(KEPT.untouchedOffers)}`,
  },
  {
    what: 'Kontakt onoga ko je prijavio zloupotrebu',
    how: `${days(KEPT.reporterContact)} posle obrade prijave`,
  },
  {
    what: 'Tekst prijave zloupotrebe',
    how: `${days(KEPT.handledReports)} posle obrade prijave`,
  },
  { what: 'Posete, zajedno sa IP adresom', how: days(KEPT.visits) },
  { what: 'Podaci o završenim prijavama na nalog', how: days(KEPT.endedSessions) },
  { what: 'Iskorišćeni i istekli linkovi iz poruka', how: days(KEPT.usedTokens) },
  {
    what: 'Evidencija poslatih poruka e-pošte',
    how: `${days(KEPT.sentNotifications)}, a neuspelih ${days(KEPT.failedNotifications)}`,
  },
  // A setting of the server: BACKUP_RETENTION_DAYS.
  { what: 'Rezervne kopije', how: '14 dana' },
  {
    what: 'Evidencija odluka administratora',
    how: 'trajno, bez kontakt podataka, da bi odluke mogle da se provere',
  },
];

usePageSeo({
  title: 'Politika privatnosti',
  description:
    'Koje podatke prikupljamo, šta je javno, ko vidi Vaš kontakt, koliko dugo čuvamo podatke i kako da ih preuzmete ili obrišete.',
});
</script>

<template>
  <div>
    <SitePageHeader title="Politika privatnosti" :crumbs="[{ label: 'Politika privatnosti' }]">
      Prikupljamo samo ono bez čega pomoć ne može da se dogovori.
    </SitePageHeader>

    <div class="shell">
      <SiteLegalNotice />

      <div class="prose mt-10">
        <h2>Ko je odgovoran za podatke</h2>
        <p>
          <template v-if="operatorName">Rukovalac podacima je {{ operatorName }}.</template>
          <template v-else>Podaci o rukovaocu još nisu uneti.</template>
          {{ ' ' }}
          <template v-if="contactEmail"
            >Za sva pitanja o ličnim podacima pišite na
            <a :href="`mailto:${contactEmail}`">{{ contactEmail }}</a>.</template
          >
          <template v-else>Kontakt za pitanja o podacima još nije unet.</template>
        </p>

        <h2>Šta prikupljamo i zašto</h2>
        <ul>
          <li>
            <strong>Nalog:</strong> ime koje sami izaberete, e-pošta, lozinka i, ako želite, telefon
            i vreme kada ste dostupni. Služe za prijavu i obaveštenja. Lozinku čuvamo samo u obliku
            iz kog ne može da se pročita.
          </li>
          <li>
            <strong>Projekat obnove:</strong> opis štete, približna lokacija, fotografije i spisak
            potreba. Objavljuju se tek kada na to pristanete i kada ih administrator pregleda.
          </li>
          <li>
            <strong>Telefon porodice:</strong> javan je samo uz posebnu saglasnost, koju možete da
            povučete kad god želite.
          </li>
          <li>
            <strong>Ponuda pomoći:</strong> ime, telefon ili e-pošta i poruka onoga ko nudi pomoć.
            Vidi ih samo porodica kojoj je ponuda upućena. Administrator vidi samo da porodica ima
            ponudu bez odgovora, da bi mogao da je podseti.
          </li>
          <li>
            <strong>Podsetnici:</strong> na adresu iz naloga povremeno šaljemo poruku o ponudi bez
            odgovora, o nedovršenoj prijavi i pitanje da li je pomoć stigla. Možete da ih isključite
            u podešavanjima naloga.
          </li>
          <li>
            <strong>Javna ponuda na spisku „Ko nudi pomoć”:</strong> ime ili naziv, opis, mesto i
            telefon onoga ko nudi materijal, rad ili prevoz. Objavljuje se uz njegovu saglasnost i
            posle pregleda, a može da je pauzira ili obriše kad god želi.
          </li>
          <li>
            <strong>Profil organizacije:</strong> naziv, delatnost, opis, logotip i, ako želite,
            javni kontakt.
          </li>
          <li>
            <strong>Prijava zloupotrebe:</strong> opis problema i kontakt, ako odlučite da ga
            ostavite.
          </li>
          <li>
            <strong>Tehnički podaci:</strong> vrsta pregledača za svaku aktivnu prijavu, da biste
            mogli da prepoznate nepoznat uređaj. U zapisima servera IP adresa se čuva skraćena, tako
            da ne ukazuje na jednu osobu.
          </li>
          <li>
            <strong>Posete sajtu:</strong> IP adresa, država, vrsta uređaja, pregledač i operativni
            sistem, sajt sa kog ste došli (na primer Google ili Facebook), prva strana koju ste
            otvorili, vreme i broj otvorenih strana. Služe da znamo odakle ljudi saznaju za sajt i
            da primetimo zloupotrebu. Ne beležimo šta tražite u pretrazi ni strane Vašeg naloga, i
            posete ne povezujemo sa nalogom.
          </li>
        </ul>
        <p>
          Ne tražimo matični broj, broj lične karte, dokaze o vlasništvu, brojeve računa ni podatke
          o zdravlju. Molimo Vas da ih i sami ne unosite.
        </p>

        <h2>Šta je javno, a šta nije</h2>
        <p>
          <strong>Javno:</strong> naslov, opis i fotografije projekta, naselje i približna lokacija,
          potrebe, potvrđene količine, ime za kontakt koje sami izaberete, vreme za pozive i, uz
          posebnu saglasnost, broj telefona.
        </p>
        <p>
          <strong>Nikada nije javno:</strong> podaci o posetama, e-pošta i telefon iz naloga, tačna
          adresa, ponude koje ste dobili i imena ljudi koji su pomogli, osim organizacija koje su na
          to pristale.
        </p>
        <p>
          Broj telefona nije deo stranice, već se prikazuje tek kada ga posetilac zatraži, a broj
          takvih zahteva je ograničen. To otežava automatsko prikupljanje, ali ne može potpuno da ga
          spreči.
        </p>

        <h2>Fotografije</h2>
        <p>
          Svaku fotografiju ponovo snimamo u novi fajl i uklanjamo skrivene podatke, kao što su
          mesto snimanja i model telefona. Ono što se na fotografiji vidi ne menjamo, pa proverite
          da na njoj nema lica dece, dokumenata, tablica ni kućnog broja.
        </p>

        <h2>Na osnovu čega obrađujemo podatke</h2>
        <p>
          Javno objavljivanje i prosleđivanje kontakta porodici zasnovani su na Vašem pristanku.
          Podaci o nalogu potrebni su da bismo Vam omogućili korišćenje platforme, a ograničavanje
          zahteva, evidencija odluka i podaci o posetama da bismo je zaštitili od zloupotrebe i
          znali kako ljudi dolaze do nje. Primenjuje se Zakon o zaštiti podataka o ličnosti
          („Službeni glasnik RS”, broj 87/2018).
        </p>

        <h2>Kome dajemo podatke</h2>
        <p>
          Porodica i onaj ko joj nudi pomoć dobijaju međusobni kontakt u opisanim okolnostima.
          Tehnički pristup mogu da imaju pružalac servera i pružalac usluge e-pošte, samo u meri
          potrebnoj za rad platforme. Posete beležimo sami, na svom serveru, bez Google Analytics-a
          i sličnih alata, a vide ih samo administratori. Podatke ne prodajemo i ne koristimo ih za
          oglašavanje.
        </p>
      </div>

      <section aria-labelledby="retention-title" class="mt-14 max-w-(--container-text)">
        <h2 id="retention-title" class="text-h2">Koliko dugo čuvamo podatke</h2>
        <dl class="border-ink mt-5 border-t-2">
          <div
            v-for="item in RETENTION"
            :key="item.what"
            class="border-rule grid gap-x-8 border-b py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
          >
            <dt class="font-semibold">{{ item.what }}</dt>
            <dd>{{ item.how }}</dd>
          </div>
        </dl>
      </section>

      <div class="prose mt-14">
        <h2 id="kolacici">Kolačići</h2>
        <p>
          Ako se ne prijavite na nalog, sajt ne postavlja nijedan kolačić. Posle prijave koristimo
          tri, i sva tri su neophodna: dva održavaju prijavu (<code>ob_access</code> i
          <code>ob_refresh</code>), a treći (<code>ob_csrf</code>) sprečava da neki drugi sajt nešto
          uradi u Vaše ime. Zato Vas ne pitamo za pristanak, već Vas samo obaveštavamo.
        </p>
        <p>
          Kada zatvorite obaveštenje o kolačićima, Vaš pregledač pamti samo to da ste ga videli
          (<code>ob_cookie_notice</code>). Taj podatak ostaje na Vašem uređaju i ne šalje se nama.
        </p>

        <h2>Zaštita obrazaca od robota</h2>
        <p>
          Pre slanja obrasca Vaš pregledač sam reši mali računski zadatak sa našeg servera. Tako
          otežavamo automatsko slanje lažnih prijava. Za to ne koristimo usluge drugih kompanija i
          ne prikupljamo nove podatke o Vama.
        </p>

        <h2>Vaša prava</h2>
        <ul>
          <li>da vidite i ispravite svoje podatke, u podešavanjima naloga</li>
          <li>da preuzmete kopiju svih svojih podataka, takođe u podešavanjima naloga</li>
          <li>da sakrijete broj telefona ili ceo projekat, odmah i bez obrazloženja</li>
          <li>da obrišete nalog i sve uz njega</li>
          <li>da povučete svaku saglasnost i da se usprotivite obradi</li>
          <li>
            da podnesete pritužbu Povereniku za informacije od javnog značaja i zaštitu podataka o
            ličnosti (<a href="https://www.poverenik.rs" rel="noopener">poverenik.rs</a>)
          </li>
        </ul>
        <p>
          Ako ste poslali ponudu bez naloga, u poruci koju ste dobili e-poštom postoji link kojim je
          otkazujete.
        </p>

        <h2>Izmene ovog teksta</h2>
        <p>
          Kada promenimo način na koji obrađujemo podatke, promenićemo i ovaj tekst. Ako je za
          izmenu potrebna nova saglasnost, tražićemo je.
        </p>
      </div>
    </div>
  </div>
</template>
