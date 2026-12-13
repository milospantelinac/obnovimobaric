<script setup lang="ts">
import { formatDate, formatQuantity, isEditable, type OwnerProjectUpdate } from '@obnovimo/shared';

const api = useApi();
const route = useRoute();
const { project } = useManagedProject();
const { isRunning, run } = useAction();

usePageSeo(() => ({ title: 'Napredak obnove', description: 'Novosti sa obnove.', noindex: true }));

const page = computed(() => Number(firstQueryValue(route.query.page)) || 1);
const { data, error, status, refresh } = await useAsyncData(
  `updates:${project.value.id}`,
  () => api.projects.ownUpdates(project.value.id, page.value),
  { watch: [page] },
);

const canEdit = computed(() => isEditable(project.value.status));
const removing = shallowRef<OwnerProjectUpdate | null>(null);
const isOwnWriting = ({ type }: OwnerProjectUpdate): boolean =>
  type === 'FAMILY_UPDATE' || type === 'PHOTOS_ADDED';

async function remove(): Promise<void> {
  const update = removing.value;
  if (!update) return;
  const isDone = await run(async () => {
    await api.projects.deleteUpdate(project.value.id, update.id);
    await refresh();
  }, 'Objava je obrisana.');
  if (isDone) removing.value = null;
}
</script>

<template>
  <div>
    <h1 class="text-h1 font-extrabold" tabindex="-1">Napredak obnove</h1>
    <p class="text-lead text-ink-soft mt-3 max-w-(--container-text)">
      Javite ljudima kako napreduje obnova. Oni koji su pomogli rado će to pročitati.
    </p>

    <section v-if="canEdit && project.publishedAt" aria-labelledby="new-title" class="mt-8">
      <h2 id="new-title" class="text-h3 mb-5">Nova objava</h2>
      <UpdateForm class="max-w-(--container-form)" @published="refresh()" />
    </section>
    <p v-else class="mt-6">
      {{
        project.publishedAt
          ? 'Novosti trenutno ne mogu da se objavljuju.'
          : 'Novosti možete da objavljujete tek kada projekat bude objavljen.'
      }}
    </p>

    <section aria-labelledby="published-title" class="mt-12">
      <h2 id="published-title" class="text-h3">Na stranici projekta</h2>
      <UiRequest :pending="status === 'pending' && !data" :error="error" @retry="refresh()">
        <p v-if="!data?.items.length" class="text-ink-soft mt-3">Još nema objava.</p>
        <template v-else>
          <ul class="border-ink mt-4 border-t-2">
            <li v-for="update in data.items" :key="update.id" class="border-rule border-b py-5">
              <p class="text-small text-ink-soft">{{ formatDate(update.createdAt) }}</p>
              <h3 class="text-h4">{{ updateHeading(update) }}</h3>
              <p v-if="update.quantity !== null && update.unit" class="figures">
                {{ formatQuantity(update.quantity, update.unit) }}
              </p>
              <p v-if="update.body" class="user-text mt-1 max-w-(--container-text)">
                {{ update.body }}
              </p>
              <ul v-if="update.images.length > 0" class="mt-3 flex flex-wrap gap-2">
                <li v-for="image in update.images" :key="image.id">
                  <PrivatePhoto :image="image" class="bg-sage h-24 w-36 object-cover" />
                </li>
              </ul>
              <p v-if="update.isHidden" class="text-danger mt-2">
                Administrator je sakrio ovu objavu, pa je drugi ne vide.
              </p>
              <button
                v-if="canEdit && isOwnWriting(update)"
                type="button"
                class="link min-h-11"
                @click="removing = update"
              >
                Obriši<span class="sr-only">: {{ updateHeading(update) }}</span>
              </button>
            </li>
          </ul>
          <UiPagination
            :page="data.page"
            :total-pages="data.totalPages"
            label="Strane sa objavama"
            class="mt-8"
          />
        </template>
      </UiRequest>
    </section>

    <UiConfirm
      :model-value="removing !== null"
      title="Obrisati ovu objavu?"
      confirm-label="Obriši"
      danger
      :running="isRunning"
      @update:model-value="removing = null"
      @confirm="remove"
    >
      <p v-if="removing" class="font-semibold">{{ updateHeading(removing) }}</p>
      <p>Nestaće sa stranice projekta. Fotografije iz nje ostaju među fotografijama projekta.</p>
    </UiConfirm>
  </div>
</template>
