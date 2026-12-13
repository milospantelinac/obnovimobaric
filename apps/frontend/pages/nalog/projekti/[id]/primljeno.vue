<script setup lang="ts">
import { formatDate, formatQuantity, type OwnerContribution } from '@obnovimo/shared';

const api = useApi();
const route = useRoute();
const { project, reload } = useManagedProject();

usePageSeo(() => ({ title: 'Primljene donacije', description: 'Primljena pomoć.', noindex: true }));

const page = computed(() => Number(firstQueryValue(route.query.page)) || 1);
const { data, error, status, refresh } = await useAsyncData(
  `contributions:${project.value.id}`,
  () => api.projects.contributions(project.value.id, page.value),
  { watch: [page] },
);

const base = computed(() => `/nalog/projekti/${project.value.id}`);
const withdrawing = shallowRef<OwnerContribution | null>(null);

function summary({ quantity, completedScope, requirement }: OwnerContribution): string {
  if (quantity !== null && requirement.unit) return formatQuantity(quantity, requirement.unit);
  return completedScope ?? '';
}

async function withdraw(reason: string): Promise<void> {
  if (!withdrawing.value) return;
  await api.voidContribution(withdrawing.value.id, reason);
  await Promise.all([refresh(), reload()]);
}
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Primljene donacije</h1>
    <p class="text-lead text-ink-soft mt-3 max-w-(--container-text)">
      Sve što ste potvrdili da je stiglo ili da je urađeno. Imena i beleške vidite samo Vi.
    </p>
    <p class="mt-3">
      Novu pomoć potvrđujete kod same potrebe:
      <NuxtLink :to="`${base}/materijal`" class="link">materijal</NuxtLink> ili
      <NuxtLink :to="`${base}/usluge`" class="link">usluge</NuxtLink>.
    </p>

    <UiRequest :pending="status === 'pending' && !data" :error="error" @retry="refresh()">
      <UiEmpty v-if="!data?.items.length" title="Još ništa nije potvrđeno" class="mt-8">
        <p>
          Kada stigne materijal ili neko obavi posao, potvrdite to. Tako se vidi dokle je obnova
          stigla i šta još nedostaje.
        </p>
      </UiEmpty>
      <template v-else>
        <ul class="border-ink mt-8 border-t-2">
          <li v-for="item in data.items" :key="item.id" class="border-rule border-b py-5">
            <div class="flex flex-wrap items-baseline">
              <h2
                class="text-h4"
                :class="{ 'text-ink-soft line-through': item.status === 'VOIDED' }"
              >
                {{ item.requirement.title }}
              </h2>
              <p
                v-if="item.quantity !== null"
                class="amount"
                :class="{ 'text-ink-soft line-through': item.status === 'VOIDED' }"
              >
                <span class="leader" aria-hidden="true" />{{ summary(item) }}
              </p>
            </div>
            <p v-if="item.completedScope" class="user-text">{{ item.completedScope }}</p>
            <p class="text-ink-soft mt-1">
              {{ formatDate(item.confirmedAt)
              }}<template v-if="item.organization || item.donorLabel">
                Pomogli su: {{ item.donorLabel ?? item.organization?.name }}</template
              >
            </p>
            <p v-if="item.note" class="user-text text-ink-soft">Beleška: {{ item.note }}</p>
            <p v-if="item.status === 'VOIDED'" class="mt-1">
              Potvrda je poništena. Razlog: {{ item.voidReason }}
            </p>
            <button v-else type="button" class="link min-h-11" @click="withdrawing = item">
              Poništi, potvrđeno je greškom<span class="sr-only"
                >: {{ item.requirement.title }}</span
              >
            </button>
          </li>
        </ul>
        <UiPagination
          :page="data.page"
          :total-pages="data.totalPages"
          label="Strane sa primljenim donacijama"
          class="mt-8"
        />
      </template>
    </UiRequest>

    <UiReason
      v-if="withdrawing"
      title="Poništiti potvrdu?"
      label="Šta je bilo pogrešno?"
      hint="Na primer: upisana je pogrešna količina."
      confirm-label="Poništi potvrdu"
      danger
      :maxlength="300"
      :action="withdraw"
      done="Potvrda je poništena, a količina vraćena među potrebe."
      @close="withdrawing = null"
    >
      <p class="font-semibold">{{ withdrawing.requirement.title }}, {{ summary(withdrawing) }}</p>
      <p>Ova pomoć se više neće računati, a objava o njoj nestaje sa stranice projekta.</p>
    </UiReason>
  </div>
</template>
