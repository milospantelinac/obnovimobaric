<script setup lang="ts">
import {
  Building2,
  CircleCheck,
  Clock,
  FilePen,
  Flag,
  FolderOpen,
  Hammer,
  HandHelping,
  Handshake,
  MessageSquareText,
  Package,
  TriangleAlert,
  Users,
} from '@lucide/vue';
import {
  formatNumber,
  pluralize,
  PLURALS,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUSES,
} from '@obnovimo/shared';

const api = useApi();
const notice = useNotice();
const { isRunning, run } = useAction();
const {
  data: overview,
  error,
  refresh,
} = await useAsyncData('admin-overview', () => api.admin.overview());
const {
  data: numbers,
  error: numbersError,
  refresh: reloadNumbers,
} = useAsyncData('admin-statistics', () => api.admin.statistics());
const {
  data: visits,
  error: visitsError,
  refresh: reloadVisits,
} = useAsyncData('admin-dashboard-visits', () => api.admin.visitSummary({ period: '30d' }));

/** In the order in which they should be dealt with: what endangers somebody comes first. */
const queues = computed(() => {
  if (!overview.value) return [];
  const waiting = overview.value;
  return [
    {
      label: 'Prijave zloupotrebe i grešaka',
      hint: 'Posetioci javljaju da je nešto netačno, opasno ili privatno.',
      count: waiting.openReports,
      to: '/admin/prijave?status=open,in_review',
      icon: Flag,
    },
    {
      label: 'Projekti koji čekaju pregled',
      hint: 'Porodice čekaju da njihova prijava postane javna.',
      count: waiting.pendingProjects,
      to: '/admin/projekti?status=pending_review',
      icon: FolderOpen,
    },
    {
      label: 'Projekti izmenjeni posle pregleda',
      hint: 'Izmene su već javne. Proverite da se ne vidi nešto privatno.',
      count: waiting.changedProjects,
      to: '/admin/projekti?flag=changed',
      icon: FilePen,
    },
    {
      label: 'Zahtevi za oznaku „hitno”',
      hint: 'Dok ne odlučite, potreba je označena kao važna.',
      count: waiting.urgencyRequests,
      to: '/admin/projekti?flag=urgency',
      icon: TriangleAlert,
    },
    {
      label: 'Ponude bez odgovora',
      hint: 'Neko želi da pomogne, a porodica se nije javila više od dva dana.',
      count: waiting.waitingOffers,
      to: '/admin/ponude',
      icon: MessageSquareText,
    },
    {
      label: 'Nove ponude pomoći',
      hint: 'Firme i pojedinci čekaju da budu na spisku ko nudi pomoć.',
      count: waiting.pendingProviders,
      to: '/admin/ponudjaci?status=pending_review',
      icon: HandHelping,
    },
    {
      label: 'Profili organizacija',
      hint: 'Novi profili i profili sa izmenjenim javnim podacima.',
      count: waiting.pendingOrganizations,
      to: '/admin/organizacije?status=pending_review',
      icon: Building2,
    },
  ];
});
const isQuiet = computed(() => queues.value.every(({ count }) => count === 0));

const reviewTime = computed(() => {
  const hours = numbers.value?.medianReviewHours;
  if (hours === null || hours === undefined) return '–';
  if (hours < 1) return '< 1 h';
  return hours < 48
    ? `${formatNumber(Math.round(hours))} h`
    : pluralize(Math.round(hours / 24), PLURALS.day);
});
/** Counted in the database at this moment. Nothing here is estimated. */
const tiles = computed(() => {
  const now = numbers.value;
  if (!now) return [];
  return [
    { label: 'Javni projekti', value: now.publishedProjects, icon: FolderOpen },
    { label: 'Završene obnove', value: now.completedProjects, icon: CircleCheck },
    { label: 'Traženi materijal, stavke', value: now.activeMaterialRequirements, icon: Package },
    { label: 'Tražene usluge', value: now.activeServiceRequirements, icon: Hammer },
    { label: 'Ponude za 30 dana', value: now.offersLast30Days, icon: Handshake },
    { label: 'Potvrđena pomoć za 30 dana', value: now.contributionsLast30Days, icon: CircleCheck },
    { label: 'Ko nudi pomoć', value: now.providers, icon: HandHelping },
    { label: 'Aktivni nalozi', value: now.activeUsers, icon: Users },
  ].map((tile) => ({ ...tile, value: formatNumber(tile.value) }));
});
const statuses = computed(() =>
  PROJECT_STATUSES.map((status) => ({
    status,
    count: numbers.value?.projectsByStatus[status] ?? 0,
  })).filter(({ count }) => count > 0),
);

async function retryMessages(): Promise<void> {
  await run(async () => {
    await api.admin.retryNotifications();
    await refresh();
    notice.success('Poruke su ponovo u redu za slanje. Stići će za koji minut.');
  });
}
</script>

<template>
  <AdminPage title="Kontrolna tabla">
    <UiRequest :pending="false" :error="error" class="space-y-6" @retry="refresh()">
      <UiAlert
        v-if="overview && overview.failedNotifications > 0"
        tone="error"
        title="Neke e-poruke nisu poslate"
      >
        <p>
          Broj poruka koje ni posle više pokušaja nisu poslate:
          <strong>{{ overview.failedNotifications }}</strong>. Najčešći razlog je prekid rada
          servera za e-poštu.
        </p>
        <UiButton variant="secondary" class="mt-4" :loading="isRunning" @click="retryMessages"
          >Pokušaj ponovo</UiButton
        >
      </UiAlert>

      <section aria-labelledby="queues-title">
        <h2 id="queues-title" class="text-h3">Šta čeka na Vas</h2>
        <p v-if="isQuiet" class="text-ink-soft mt-1">Trenutno ništa. Sve je pregledano.</p>
        <ul class="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <li
            v-for="queue in queues"
            :key="queue.to"
            class="group rounded-surface hover:border-forest relative flex min-w-0 flex-wrap gap-4 border p-5"
            :class="queue.count > 0 ? 'border-field bg-white' : 'border-rule bg-sage'"
          >
            <span
              class="rounded-control flex h-11 w-11 shrink-0 items-center justify-center"
              :class="queue.count > 0 ? 'bg-forest text-white' : 'text-forest bg-white'"
            >
              <component :is="queue.icon" :size="22" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-[1_1_9rem]">
              <span class="font-display figures text-h2 block font-extrabold">{{
                queue.count
              }}</span>
              <NuxtLink
                :to="queue.to"
                class="mt-1 block leading-snug font-semibold underline-offset-4 group-hover:underline after:absolute after:inset-0"
                >{{ queue.label }}</NuxtLink
              >
              <span class="text-small text-ink-soft mt-1 block">{{ queue.hint }}</span>
            </span>
          </li>
        </ul>
      </section>
    </UiRequest>

    <AdminPanel
      title="Posete u poslednjih 30 dana"
      :more="{ label: 'Cela statistika', to: '/admin/statistika?period=30d' }"
    >
      <UiRequest :pending="!visits && !visitsError" :error="visitsError" @retry="reloadVisits()">
        <VisitChart v-if="visits" :summary="visits" label="Posete u poslednjih 30 dana" />
      </UiRequest>
    </AdminPanel>

    <section aria-labelledby="numbers-title">
      <h2 id="numbers-title" class="text-h3">Sajt u brojevima</h2>
      <UiRequest
        :pending="!numbers && !numbersError"
        :error="numbersError"
        class="mt-4 space-y-4"
        @retry="reloadNumbers()"
      >
        <dl
          class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <AdminTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
        </dl>
        <div class="grid gap-4 xl:grid-cols-2">
          <AdminPanel title="Svi projekti po statusu">
            <ul v-if="statuses.length > 0" class="space-y-2">
              <li
                v-for="{ status, count } in statuses"
                :key="status"
                class="flex items-center justify-between gap-4"
              >
                <NuxtLink
                  :to="`/admin/projekti?status=${status.toLowerCase()}`"
                  class="link flex min-h-11 items-center"
                  >{{ PROJECT_STATUS_LABELS[status] }}</NuxtLink
                >
                <span class="figures font-semibold">{{ formatNumber(count) }}</span>
              </li>
            </ul>
            <p v-else class="text-ink-soft">Još nema projekata.</p>
          </AdminPanel>
          <AdminPanel title="Na šta pazimo">
            <p class="flex gap-3">
              <Clock :size="22" class="text-forest mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                Pola projekata pregledamo za najviše:
                <strong class="figures">{{ reviewTime }}</strong>
              </span>
            </p>
            <ul class="mt-4 list-disc space-y-2 pl-5">
              <li>
                Odobravanje znači da je tekst razumljiv i da se ne vidi ništa privatno. Ne znači da
                je šteta proverena ni da je kuća bezbedna.
              </li>
              <li>Porodica sama dogovara pomoć i sama potvrđuje šta je stiglo.</li>
              <li>
                Kada nešto vraćate, odbijate ili sklanjate, napišite jasan razlog. Porodica ga
                dobija e-poštom.
              </li>
            </ul>
          </AdminPanel>
        </div>
      </UiRequest>
    </section>
  </AdminPage>
</template>
