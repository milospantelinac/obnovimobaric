<script setup lang="ts">
const { initiative } = useAppConfig();
</script>

<template>
  <NeedsDirectory
    type="SERVICE"
    path="/usluge"
    title="Potrebne usluge"
    intro="Poslovi koji čekaju majstora, vozača, inženjera ili par vrednih ruku. Izaberite šta umete da radite."
    :seo-description="`Majstorske usluge, prevoz, mehanizacija i stručna pomoć potrebni za obnovu domova u ${initiative.place.locative}. Izaberite posao i javite se porodici direktno.`"
  />
</template>
