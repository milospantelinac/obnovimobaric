<script setup lang="ts">
import { CircleCheck, Clock, EyeOff, MapPin, Pause, Phone } from '@lucide/vue';
import {
  type AdminProvider,
  CONTACT_METHOD_LABELS,
  formatDate,
  formatPhone,
  ORGANIZATION_STATUS_LABELS,
  PROVIDER_KIND_LABELS,
} from '@obnovimo/shared';

/** Offers of help for the public list. Each one is read before families see it. */
const api = useApi();
const { data: overview } = useNuxtData('admin-overview');
const { isRunning, run } = useAction();
const { list, error, isPending, reload } = await useAdminList(
  'providers',
  ['status', 'q'],
  api.admin.providers,
);
const views = computed(() => [
  {
    label: 'Čekaju pregled',
    query: { status: 'pending_review' },
    count: overview.value?.pendingProviders,
  },
  { label: 'Javne', query: { status: 'published' } },
  { label: 'Sakrivene', query: { status: 'hidden' } },
  { label: 'Sve', query: {} },
]);
const ICONS = { PENDING_REVIEW: Clock, PUBLISHED: CircleCheck, HIDDEN: EyeOff };
const TONES = { PENDING_REVIEW: 'attention', PUBLISHED: 'good', HIDDEN: 'plain' } as const;

const hiding = shallowRef<AdminProvider | null>(null);
function publish(provider: AdminProvider): Promise<boolean> {
  return run(async () => {
    await api.admin.reviewProvider(provider.id, { status: 'PUBLISHED' });
    await reload();
  }, `Ponuda je na javnom spisku: ${provider.name}.`);
}
async function hide(reviewNote: string): Promise<void> {
  if (!hiding.value) return;
  await api.admin.reviewProvider(hiding.value.id, { status: 'HIDDEN', reviewNote });
  await reload();
}
</script>

<template>
  <AdminPage title="Ko nudi pomoć">
    <template #intro>
      Firme i pojedinci koji besplatno nude materijal, rad, znanje ili prevoz. Pre objavljivanja
      pozovite broj i proverite da li je ponuda stvarna i da se pomoć ne naplaćuje.
    </template>
    <AdminViews label="Prikaz ponuda pomoći" :views="views" />
    <AdminSearch label="Ime, opis ili mesto" />
    <UiRequest :pending="isPending" :error="error" class="space-y-5" @retry="reload()">
      <template v-if="list">
        <p role="status" class="text-ink-soft">Ukupno: {{ list.total }}</p>
        <ul v-if="list.items.length > 0" class="grid gap-4 xl:grid-cols-2">
          <AdminCard
            v-for="provider in list.items"
            :key="provider.id"
            :quiet="provider.status === 'HIDDEN'"
          >
            <template #state>
              <UiTag :icon="ICONS[provider.status]" :tone="TONES[provider.status]">{{
                ORGANIZATION_STATUS_LABELS[provider.status]
              }}</UiTag>
              <UiTag v-if="!provider.isActive" :icon="Pause">Na pauzi</UiTag>
            </template>
            <template #date>{{ formatDate(provider.createdAt) }}</template>

            <p class="text-small text-ink-soft">{{ PROVIDER_KIND_LABELS[provider.kind] }}</p>
            <h2 class="text-h3">{{ provider.name }}</h2>
            <HelpGroupTags :groups="provider.assistanceTypes" class="mt-3" />
            <p class="user-text mt-3">{{ provider.description }}</p>
            <ul class="mt-3 space-y-1">
              <li class="flex gap-2">
                <MapPin :size="20" class="text-forest mt-1 shrink-0" aria-hidden="true" />
                {{ provider.area }}
              </li>
              <li class="flex gap-2">
                <Phone :size="20" class="text-forest mt-1 shrink-0" aria-hidden="true" />
                <span>
                  <a :href="`tel:${provider.phone}`" class="link figures">{{
                    formatPhone(provider.phone)
                  }}</a>
                  <span class="text-ink-soft">
                    ({{
                      provider.contactMethods
                        .map((method) => CONTACT_METHOD_LABELS[method])
                        .join(', ')
                    }})<template v-if="provider.contactHours"
                      >, {{ provider.contactHours }}</template
                    >
                  </span>
                </span>
              </li>
            </ul>
            <p class="text-small text-ink-soft break-long mt-3">
              Nalog: {{ provider.owner.displayName }}, {{ provider.owner.email }}
            </p>
            <p v-if="provider.reviewNote" class="text-small mt-1">
              <span class="text-ink-soft">Napomena za ponuđača:</span> {{ provider.reviewNote }}
            </p>

            <template #actions>
              <UiButton
                v-if="provider.status !== 'PUBLISHED'"
                :loading="isRunning"
                @click="publish(provider)"
                >Objavi<span class="sr-only">: {{ provider.name }}</span></UiButton
              >
              <button
                v-if="provider.status !== 'HIDDEN'"
                type="button"
                class="link min-h-11"
                @click="hiding = provider"
              >
                {{ provider.status === 'PUBLISHED' ? 'Sakrij' : 'Vrati na ispravku'
                }}<span class="sr-only">: {{ provider.name }}</span>
              </button>
            </template>
          </AdminCard>
        </ul>
        <UiEmpty v-else title="Nema ponuda u ovom prikazu" />
        <UiPagination :page="list.page" :total-pages="list.totalPages" label="Stranice ponuda" />
      </template>
    </UiRequest>

    <UiReason
      v-if="hiding"
      title="Ponuda neće biti na javnom spisku"
      label="Šta treba ispraviti?"
      hint="Ponuđač će ovo videti kada se prijavi na svoj nalog."
      field="reviewNote"
      confirm-label="Sačuvaj"
      :maxlength="500"
      :action="hide"
      done="Ponuda nije na javnom spisku."
      @close="hiding = null"
    >
      <p class="font-semibold">{{ hiding.name }}</p>
    </UiReason>
  </AdminPage>
</template>
