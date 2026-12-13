<script setup lang="ts">
import { CircleCheck, CircleSlash, Clock } from '@lucide/vue';
import {
  type AdminUserRow,
  formatDate,
  pluralize,
  PLURALS,
  USER_ROLE_LABELS,
  USER_STATUS_LABELS,
  type UserStatus,
} from '@obnovimo/shared';
import type { Component } from 'vue';

const api = useApi();
const { isRunning, run } = useAction();
const { list, error, isPending, reload } = await useAdminList(
  'users',
  ['role', 'status', 'q'],
  api.admin.users,
);
const views = [
  { label: 'Svi', query: {} },
  { label: 'Porodice', query: { role: 'family' } },
  { label: 'Donatori', query: { role: 'donor' } },
  { label: 'Organizacije', query: { role: 'organization' } },
  { label: 'Nude pomoć', query: { role: 'provider' } },
  { label: 'Administratori', query: { role: 'admin' } },
  { label: 'Suspendovani', query: { status: 'suspended' } },
];

const STATUS: Partial<Record<UserStatus, { icon: Component; tone: 'good' | 'danger' }>> = {
  ACTIVE: { icon: CircleCheck, tone: 'good' },
  SUSPENDED: { icon: CircleSlash, tone: 'danger' },
};

const suspending = shallowRef<AdminUserRow | null>(null);
async function suspend(reason: string): Promise<void> {
  if (!suspending.value) return;
  await api.admin.moderateUser(suspending.value.id, { action: 'SUSPEND', reason });
  await reload();
}
function reactivate(user: AdminUserRow): Promise<boolean> {
  return run(async () => {
    await api.admin.moderateUser(user.id, { action: 'REACTIVATE' });
    await reload();
  }, `Nalog je ponovo aktivan: ${user.displayName}.`);
}
</script>

<template>
  <AdminPage title="Korisnici">
    <AdminViews label="Prikaz korisnika" :views="views" />
    <AdminSearch label="Ime ili e-pošta" />

    <UiRequest :pending="isPending" :error="error" class="space-y-5" @retry="reload()">
      <template v-if="list">
        <p role="status" class="text-ink-soft">Ukupno: {{ list.total }}</p>
        <ul v-if="list.items.length > 0" class="grid gap-4 xl:grid-cols-2">
          <AdminCard v-for="user in list.items" :key="user.id" :quiet="user.status !== 'ACTIVE'">
            <template #state>
              <UiTag
                :icon="STATUS[user.status]?.icon ?? Clock"
                :tone="STATUS[user.status]?.tone ?? 'plain'"
                >{{ USER_STATUS_LABELS[user.status] }}</UiTag
              >
            </template>
            <template #date>Otvoren {{ formatDate(user.createdAt) }}</template>
            <h2 class="text-h4">{{ user.displayName }}</h2>
            <p class="break-long">
              {{ user.email
              }}<span v-if="!user.emailVerified" class="text-ink-soft"> (nije potvrđena)</span>
            </p>
            <p class="text-small text-ink-soft mt-1">
              {{ user.roles.map((role) => USER_ROLE_LABELS[role]).join(', ')
              }}<template v-if="user.projectCount > 0">
                · {{ pluralize(user.projectCount, PLURALS.project) }}</template
              >
            </p>
            <p v-if="user.suspensionReason" class="user-text mt-2">
              Razlog: {{ user.suspensionReason }}
            </p>
            <template v-if="!user.roles.includes('ADMIN')" #actions>
              <button
                v-if="user.status === 'SUSPENDED'"
                type="button"
                class="link min-h-11"
                :disabled="isRunning"
                @click="reactivate(user)"
              >
                Ponovo aktiviraj<span class="sr-only">: {{ user.displayName }}</span>
              </button>
              <button v-else type="button" class="link min-h-11" @click="suspending = user">
                Suspenduj<span class="sr-only">: {{ user.displayName }}</span>
              </button>
            </template>
          </AdminCard>
        </ul>
        <UiEmpty v-else title="Niko ne odgovara ovom prikazu" />
        <UiPagination :page="list.page" :total-pages="list.totalPages" label="Stranice korisnika" />
      </template>
    </UiRequest>

    <UiReason
      v-if="suspending"
      title="Suspendovati nalog?"
      label="Razlog"
      hint="Osoba će ga videti kada pokuša da se prijavi."
      confirm-label="Suspenduj nalog"
      danger
      :action="suspend"
      done="Nalog je suspendovan, a njegovi projekti više nisu javni."
      @close="suspending = null"
    >
      <p class="font-semibold">{{ suspending.displayName }}</p>
      <p>
        Osoba se odjavljuje sa svih uređaja i ne može da se prijavi. Njeni projekti i kontakt odmah
        prestaju da budu javni, a ništa se ne briše.
      </p>
    </UiReason>
  </AdminPage>
</template>
