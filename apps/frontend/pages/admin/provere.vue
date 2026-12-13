<script setup lang="ts">
import { ClipboardCheck, ClipboardX } from '@lucide/vue';
import { formatDateTime, MODERATION_ACTION_LABELS } from '@obnovimo/shared';

const api = useApi();
const { list, error, isPending, reload } = await useAdminList('verifications', [], (query) =>
  api.admin.verifications(Number(query.page ?? 1)),
);
</script>

<template>
  <AdminPage title="Provere štete">
    <template #intro>
      Beleške o proverama koje su obavila stručna lica ili nadležne službe. Dodaju se na stranici
      projekta. Pregled teksta i fotografija pre objavljivanja nije provera štete.
    </template>
    <UiRequest :pending="isPending" :error="error" class="space-y-5" @retry="reload()">
      <template v-if="list">
        <ul v-if="list.items.length > 0" class="space-y-4">
          <AdminCard v-for="entry in list.items" :key="entry.id">
            <template #state>
              <UiTag v-if="entry.action === 'DAMAGE_VERIFIED'" :icon="ClipboardCheck" tone="good">{{
                MODERATION_ACTION_LABELS[entry.action]
              }}</UiTag>
              <UiTag v-else :icon="ClipboardX">{{ MODERATION_ACTION_LABELS[entry.action] }}</UiTag>
            </template>
            <template #date>{{ formatDateTime(entry.createdAt) }} · {{ entry.moderator }}</template>
            <h2 class="text-h4">
              <NuxtLink :to="`/admin/projekti/${entry.project.id}`" class="link">{{
                entry.project.title
              }}</NuxtLink>
            </h2>
            <p v-if="entry.reason" class="mt-1">{{ entry.reason }}</p>
            <p v-if="entry.internalNote" class="user-text text-ink-soft">
              Interno: {{ entry.internalNote }}
            </p>
          </AdminCard>
        </ul>
        <UiEmpty v-else title="Još nije zabeležena nijedna provera" />
        <UiPagination :page="list.page" :total-pages="list.totalPages" label="Stranice provera" />
      </template>
    </UiRequest>
  </AdminPage>
</template>
