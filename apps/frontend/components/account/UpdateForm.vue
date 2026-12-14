<script setup lang="ts">
import { type ImageKind, LIMITS } from '@obnovimo/shared';

/**
 * News from the family. The text is saved first and the photographs follow one by one, so a weak
 * connection can't lose what has been written.
 */
const emit = defineEmits<{ published: [] }>();

const api = useApi();
const notice = useNotice();
const { project, reload } = useManagedProject();

const files = shallowRef<{ key: string; file: File; url: string }[]>([]);
const updateId = ref<string>();
const kind = ref<ImageKind>('PROGRESS');

const { uploads, isSending, hasFailed, add, retry, remove } = usePhotoUpload({
  projectId: project.value.id,
  kind: () => kind.value,
  updateId: () => updateId.value,
  onUploaded: () => undefined,
});

const form = useForm({
  initial: () => ({ title: '', body: '' }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.projectUpdateSchema),
  submit: async (values) => {
    const created = await api.projects.addUpdate(project.value.id, values);
    updateId.value = created.id;
  },
});
useUnsavedChanges(
  () => form.isDirty.value || files.value.length > 0 || isSending.value || hasFailed.value,
);

function pick(picked: File[]): void {
  files.value = [
    ...files.value,
    ...picked.map((file) => ({ key: randomId(), file, url: URL.createObjectURL(file) })),
  ];
}
function drop(key: string): void {
  files.value = files.value.filter((item) => {
    if (item.key === key) URL.revokeObjectURL(item.url);
    return item.key !== key;
  });
}
onBeforeUnmount(() => files.value.forEach(({ url }) => URL.revokeObjectURL(url)));

function onSent(): void {
  const picked = files.value.map(({ key, file }) => {
    drop(key);
    return file;
  });
  form.reset();
  if (picked.length > 0) add(picked);
  else finish();
}

// With photographs, the news is complete only when the last one has been dealt with.
watch([isSending, () => uploads.value.length], ([sending, waiting]) => {
  if (!sending && waiting === 0 && updateId.value) finish();
});

async function finish(): Promise<void> {
  updateId.value = undefined;
  notice.success('Novost je objavljena.');
  emit('published');
  await reload().catch(() => undefined);
}
</script>

<template>
  <div>
    <div v-if="uploads.length > 0" class="space-y-4">
      <p role="status">
        {{
          hasFailed && !isSending
            ? 'Tekst je objavljen, ali neke fotografije nisu poslate.'
            : 'Tekst je objavljen. Sačekajte da stignu i fotografije.'
        }}
      </p>
      <PhotoUploads :uploads="uploads" @retry="retry" @remove="remove" />
    </div>

    <UiForm v-else :form="form" class="space-y-6" @sent="onSent">
      <UiTextarea
        v-model="form.values.body"
        name="body"
        label="Šta je novo?"
        hint="Na primer: danas su stigli prozori, a od ponedeljka počinje ugradnja."
        :rows="4"
        :maxlength="LIMITS.longText.max"
      />
      <UiInput v-model="form.values.title" name="title" label="Naslov" optional :maxlength="100" />

      <div>
        <p class="font-semibold">
          Fotografije
          <span class="text-ink-soft font-normal whitespace-nowrap">(nije obavezno)</span>
        </p>
        <p class="text-small text-ink-soft mt-1">
          Bez lica dece, dokumenata, tablica automobila i kućnog broja.
        </p>
        <ul v-if="files.length > 0" class="mt-3 flex flex-wrap gap-3">
          <li v-for="(item, index) in files" :key="item.key" class="w-32">
            <img :src="item.url" alt="" class="bg-sage h-24 w-32 object-cover" />
            <button type="button" class="link text-small min-h-11" @click="drop(item.key)">
              Ukloni<span class="sr-only"> fotografiju {{ index + 1 }}</span>
            </button>
          </li>
        </ul>
        <PhotoPicker label="Izaberi fotografije" secondary class="mt-3" @pick="pick" />
        <UiChoices
          v-if="files.length > 0"
          v-model="kind"
          name="kind"
          legend="Šta prikazuju?"
          class="mt-5"
          :options="[
            { value: 'PROGRESS', label: 'Radove u toku' },
            { value: 'AFTER', label: 'Deo koji je završen' },
            { value: 'BEFORE', label: 'Štetu' },
          ]"
        />
      </div>
      <UiCaptcha />
      <UiButton type="submit" :loading="form.isSubmitting.value">Objavi</UiButton>
    </UiForm>
  </div>
</template>
