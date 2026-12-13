<script setup lang="ts">
const { initiative } = useAppConfig();
</script>

<template>
  <NeedsDirectory
    type="MATERIAL"
    path="/materijal"
    title="Potreban materijal"
    intro="Zbir svega što porodicama još nedostaje. Pronađite materijal koji imate i pogledajte kome je potreban."
    :seo-description="`Građevinski materijal koji nedostaje za obnovu domova u ${initiative.place.locative}: stolarija, crep, cement, izolacija i drugo, sa količinama i kontaktom porodica.`"
  />
</template>
