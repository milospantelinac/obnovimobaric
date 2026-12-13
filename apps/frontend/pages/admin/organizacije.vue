<script setup lang="ts">
import { CircleCheck, Clock, EyeOff } from '@lucide/vue';
import {
  type AdminOrganization,
  formatDate,
  formatPhone,
  HELP_GROUP_LABELS,
  ORGANIZATION_STATUS_LABELS,
} from '@obnovimo/shared';

const api = useApi();
const { data: overview } = useNuxtData('admin-overview');
const { isRunning, run } = useAction();
const { list, error, isPending, reload } = await useAdminList(
  'organizations',
  ['status'],
  api.admin.organizations,
);
const views = computed(() => [
  {
    label: 'Čekaju pregled',
    query: { status: 'pending_review' },
    count: overview.value?.pendingOrganizations,
  },
  { label: 'Javne', query: { status: 'published' } },
  { label: 'Sakrivene', query: { status: 'hidden' } },
  { label: 'Sve', query: {} },
]);

const ICONS = { PENDING_REVIEW: Clock, PUBLISHED: CircleCheck, HIDDEN: EyeOff };
const TONES = { PENDING_REVIEW: 'attention', PUBLISHED: 'good', HIDDEN: 'plain' } as const;

const hiding = shallowRef<AdminOrganization | null>(null);
function publish(organization: AdminOrganization): Promise<boolean> {
  return run(async () => {
    await api.admin.reviewOrganization(organization.id, { status: 'PUBLISHED' });
    await reload();
  }, `Profil je javan: ${organization.name}.`);
}
async function hide(reviewNote: string): Promise<void> {
  if (!hiding.value) return;
  await api.admin.reviewOrganization(hiding.value.id, { status: 'HIDDEN', reviewNote });
  await reload();
}
</script>

<template>
  <AdminPage title="Organizacije">
    <template #intro>
      Profil treba da pokaže ko pomaže i kako. Nije mesto za reklamu, cene ni prodaju.
    </template>
    <AdminViews label="Prikaz organizacija" :views="views" />
    <UiRequest :pending="isPending" :error="error" class="space-y-5" @retry="reload()">
      <template v-if="list">
        <ul v-if="list.items.length > 0" class="space-y-4">
          <AdminCard
            v-for="organization in list.items"
            :key="organization.id"
            :quiet="organization.status === 'HIDDEN'"
          >
            <template #state>
              <UiTag :icon="ICONS[organization.status]" :tone="TONES[organization.status]">{{
                ORGANIZATION_STATUS_LABELS[organization.status]
              }}</UiTag>
            </template>
            <template #date>Profil otvoren {{ formatDate(organization.createdAt) }}</template>
            <div class="flex flex-wrap gap-x-6 gap-y-4 sm:flex-nowrap">
              <OrganizationLogo :organization="organization" class="h-20 w-20" />
              <div class="min-w-0 flex-[1_1_12rem]">
                <h2 class="text-h3">{{ organization.name }}</h2>
                <p>{{ organization.businessActivity }}</p>
                <p v-if="organization.description" class="user-text mt-2 max-w-(--container-text)">
                  {{ organization.description }}
                </p>
                <dl class="text-small mt-3 space-y-1">
                  <div>
                    <dt class="text-ink-soft inline">Pomaže:</dt>
                    <dd class="inline">
                      {{
                        ' ' +
                        organization.assistanceTypes
                          .map((group) => HELP_GROUP_LABELS[group])
                          .join(', ')
                      }}
                    </dd>
                  </div>
                  <div v-if="organization.website">
                    <dt class="text-ink-soft inline">Veb-sajt:</dt>
                    <!-- Plain text: nobody has checked this address yet. -->
                    <dd class="inline break-long">{{ ' ' + organization.website }}</dd>
                  </div>
                  <div v-if="organization.contactPhone || organization.contactEmail">
                    <dt class="text-ink-soft inline">
                      Kontakt ({{ organization.contactPublic ? 'javan' : 'nije javan' }}):
                    </dt>
                    <dd class="inline">
                      {{
                        ' ' +
                        [
                          organization.contactPhone && formatPhone(organization.contactPhone),
                          organization.contactEmail,
                        ]
                          .filter(Boolean)
                          .join(', ')
                      }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-ink-soft inline">Nalog:</dt>
                    <dd class="inline break-long">
                      {{ ` ${organization.owner.displayName}, ${organization.owner.email}` }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-ink-soft inline">Saglasnost da se naziv navodi:</dt>
                    <dd class="inline">
                      {{
                        organization.recognitionConsent ? ' da' : ' ne, pa nije na javnom spisku'
                      }}
                    </dd>
                  </div>
                  <div v-if="organization.reviewNote">
                    <dt class="text-ink-soft inline">Napomena za organizaciju:</dt>
                    <dd class="inline">{{ ' ' + organization.reviewNote }}</dd>
                  </div>
                </dl>
              </div>
            </div>
            <template #actions>
              <UiButton
                v-if="organization.status !== 'PUBLISHED'"
                :loading="isRunning"
                @click="publish(organization)"
                >Objavi<span class="sr-only">: {{ organization.name }}</span></UiButton
              >
              <button
                v-if="organization.status !== 'HIDDEN'"
                type="button"
                class="link min-h-11"
                @click="hiding = organization"
              >
                {{ organization.status === 'PUBLISHED' ? 'Sakrij' : 'Vrati na ispravku'
                }}<span class="sr-only">: {{ organization.name }}</span>
              </button>
              <NuxtLink
                v-if="organization.status === 'PUBLISHED'"
                :to="`/organizacije/${organization.slug}`"
                class="link flex min-h-11 items-center"
                >Javni profil</NuxtLink
              >
            </template>
          </AdminCard>
        </ul>
        <UiEmpty v-else title="Nema organizacija u ovom prikazu" />
        <UiPagination
          :page="list.page"
          :total-pages="list.totalPages"
          label="Stranice organizacija"
        />
      </template>
    </UiRequest>

    <UiReason
      v-if="hiding"
      title="Profil neće biti javan"
      label="Šta treba ispraviti?"
      hint="Organizacija će ovo videti kada se prijavi na svoj nalog."
      field="reviewNote"
      confirm-label="Sačuvaj"
      :maxlength="500"
      :action="hide"
      done="Profil nije javan."
      @close="hiding = null"
    >
      <p class="font-semibold">{{ hiding.name }}</p>
    </UiReason>
  </AdminPage>
</template>
