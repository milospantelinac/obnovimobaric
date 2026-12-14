<script setup lang="ts">
import type { AccountType, SessionUser } from '@obnovimo/shared';

const route = useRoute();

const TYPES: Record<string, AccountType> = {
  porodica: 'FAMILY',
  donator: 'DONOR',
  organizacija: 'ORGANIZATION',
  ponuda: 'PROVIDER',
};
const accountType = TYPES[firstQueryValue(route.query.vrsta)] ?? null;

/** The first thing that each kind of account is for. */
async function onRegistered(user: SessionUser): Promise<void> {
  const start = user.roles.includes('FAMILY')
    ? '/prijavi-stetu'
    : user.roles.includes('ORGANIZATION')
      ? '/nalog/organizacija'
      : user.roles.includes('PROVIDER')
        ? '/nalog/nudim-pomoc'
        : '/nalog';
  await navigateTo(confirmAddressPage(safeReturnPath(route.query.nastavi, start)), {
    replace: true,
  });
}

usePageSeo({
  title: 'Otvaranje naloga',
  description:
    'Otvorite besplatan nalog da biste prijavili štetu, pratili svoje ponude pomoći ili objavili koji materijal, rad ili prevoz nudite.',
});
</script>

<template>
  <div>
    <SitePageHeader title="Otvaranje naloga" :crumbs="[{ label: 'Otvaranje naloga' }]">
      Besplatno je i traje minut.
    </SitePageHeader>
    <div class="shell">
      <div class="max-w-(--container-form)">
        <RegisterForm :account-type="accountType" @registered="onRegistered" />
        <p class="mt-7">
          Već imate nalog?
          <NuxtLink :to="{ path: '/prijava', query: route.query }" class="link font-semibold"
            >Prijavite se</NuxtLink
          >
        </p>
      </div>
    </div>
  </div>
</template>
