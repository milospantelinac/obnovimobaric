<script setup lang="ts">
const { initiative } = useAppConfig();
const { contactEmail, operatorName, repositoryUrl } = useRuntimeConfig().public;

const DOES = [
  'Objavljuje šta je kojoj porodici potrebno i u kojoj količini.',
  'Povezuje porodice i ljude koji žele da pomognu, direktno.',
  'Pokazuje šta je stiglo, kada to potvrdi sama porodica.',
  'Pregleda svaki projekat pre prvog objavljivanja.',
];
const DOES_NOT = [
  'Ne prikuplja novac i ne posreduje u plaćanju.',
  'Ne procenjuje bezbednost objekata ni stručnost majstora.',
  'Ne odlučuje kome će ko pomoći.',
  'Ne objavljuje reklame i ne prodaje podatke.',
];

usePageSeo({
  title: 'O inicijativi',
  description: `${initiative.name} povezuje porodice čiji su domovi oštećeni sa ljudima i firmama koji mogu da pomognu materijalom, radom ili prevozom. Nezavisno, besplatno i bez novca.`,
});
</script>

<template>
  <div>
    <SitePageHeader title="O inicijativi" :crumbs="[{ label: 'O inicijativi' }]">
      {{ initiative.name }} je mesto na kom porodice čiji su domovi oštećeni objave šta im je
      potrebno, a ljudi koji mogu da pomognu jave im se direktno.
    </SitePageHeader>

    <div class="shell">
      <blockquote class="border-forest border-l-4 pl-6 sm:pl-8">
        <p class="font-display text-h2 font-bold">
          Svaka porodica ima svoj projekat obnove. Svako može da pomogne konkretnoj porodici,
          konkretnim materijalom ili konkretnom uslugom. Bez novčanih transakcija i nepotrebnih
          posrednika.
        </p>
      </blockquote>
    </div>

    <section aria-labelledby="does-title" class="shell py-12 lg:py-16">
      <h2 id="does-title" class="text-h2">Uloga platforme</h2>
      <div class="mt-7 grid gap-x-16 gap-y-10 md:grid-cols-2">
        <div>
          <h3 class="text-h3">Šta radi</h3>
          <ul class="border-ink mt-3 border-t-2">
            <li v-for="item in DOES" :key="item" class="border-rule border-b py-3">{{ item }}</li>
          </ul>
        </div>
        <div>
          <h3 class="text-h3">Šta ne radi</h3>
          <ul class="border-ink mt-3 border-t-2">
            <li v-for="item in DOES_NOT" :key="item" class="border-rule border-b py-3">
              {{ item }}
            </li>
          </ul>
        </div>
      </div>
    </section>

    <div class="shell">
      <div class="prose">
        <h2>Zašto bez novca</h2>
        <p>
          Dvadeset džakova cementa je lako proveriti: stigli su ili nisu. Kada se pomaže materijalom
          i radom, porodica dobija baš ono što joj treba, a onaj ko pomaže vidi gde je njegova pomoć
          završila. Zato preko platforme ne može da se uplati novac i nigde se ne objavljuju brojevi
          računa.
        </p>

        <h2>Ko vodi inicijativu</h2>
        <p>
          <template v-if="operatorName">Platformu vodi {{ operatorName }}. </template>
          Inicijativa je nezavisna, neprofitna i politički neutralna. Ovo nije zvanična stranica
          nijedne državne ni opštinske institucije i ne nastupa u njihovo ime.
        </p>
        <p v-if="contactEmail">
          Pišite nam na <a :href="`mailto:${contactEmail}`">{{ contactEmail }}</a>.
        </p>

        <h2>Kako čuvamo poverenje</h2>
        <p>
          Uz svaki projekat piše šta je navela porodica, šta je pregledao administrator i da li je
          štetu nezavisno proverio neko treći. Te tri stvari nikada ne mešamo.
          <NuxtLink to="/transparentnost">Kako projekti postaju javni i kako brojimo</NuxtLink>
        </p>

        <template v-if="repositoryUrl">
          <h2>Otvoreni kod</h2>
          <p>
            Program koji pokreće ovaj sajt je otvoren. Svako može da proveri kako radi, da predloži
            izmenu ili da ga pokrene za drugo mesto.
            <a :href="repositoryUrl" rel="noopener">Izvorni kod</a>
          </p>
        </template>
      </div>
    </div>

    <div class="shell mt-12 flex flex-col gap-3 sm:flex-row">
      <UiButton to="/projekti" size="lg">Želim da pomognem</UiButton>
      <UiButton to="/prijavi-stetu" size="lg" variant="secondary">Potrebna mi je pomoć</UiButton>
    </div>
  </div>
</template>
