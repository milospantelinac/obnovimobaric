<script setup lang="ts">
/** A report on this site isn't a report to the state. Whoever mixes them up could miss the deadline. */
const { isOpen, deadline } = useOfficialReport();
</script>

<template>
  <UiAlert v-if="isOpen" tone="warning" :title="`Prijavite štetu i opštini, do ${deadline}`">
    <p>
      Prijava na ovom sajtu nije zvanična prijava štete. Za pomoć države potrebna je posebna prijava
      opštini Obrenovac ili Čukarica.
    </p>
    <NuxtLink to="/prijava-opstini" class="link flex min-h-11 items-center font-semibold"
      >Gde i kako se prijavljuje šteta</NuxtLink
    >
  </UiAlert>
</template>
