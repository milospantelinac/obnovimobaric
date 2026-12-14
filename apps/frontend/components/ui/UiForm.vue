<script setup lang="ts" generic="Values extends object">
import { type Form, FORM_KEY } from '~/composables/useForm';
import { prepareCaptcha } from '~/services/captcha';

const props = defineProps<{ form: Form<Values> }>();
const emit = defineEmits<{ sent: [] }>();

provide(FORM_KEY, props.form as unknown as Form);

const summary = useTemplateRef<HTMLElement>('summary');
/**
 * What was wrong at the last attempt. It stays as it is while the person corrects the fields: a list
 * that shrinks above the field would make the page jump under their fingers.
 */
const problems = shallowRef<{ path: string; text: string }[]>([]);

watch(props.form.failures, async () => {
  problems.value = Object.entries(props.form.errors.value)
    .map(([path, text]) => ({ path, text: describe(path, text), element: findField(path) }))
    .sort((a, b) => {
      if (!a.element || !b.element) return a.element ? -1 : 1;
      const isBefore =
        a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING;
      return isBefore ? -1 : 1;
    });
  await nextTick();
  // The summary is a part of the form, so its focus also prepares the next CAPTCHA.
  summary.value?.focus();
});
watch(props.form.isSubmitting, (isSubmitting) => {
  if (isSubmitting) problems.value = [];
});

/** "E-pošta: Unesite ispravnu adresu." A message alone doesn't say which field it belongs to. */
function describe(path: string, text: string): string {
  const label = props.form.labels.get(path);
  if (!label) return text;
  return `${label}${/[?.!]$/.test(label) ? '' : ':'} ${text}`;
}

function findField(path: string): HTMLElement | null {
  return document.getElementById(fieldId(props.form.id, path));
}

async function onSubmit(): Promise<void> {
  if (await props.form.submit()) emit('sent');
}

function focusField(path: string): void {
  const field = findField(path);
  // The field can be in a part of the form that is still folded.
  field?.closest('details')?.setAttribute('open', '');
  field?.focus();
  field?.scrollIntoView({ block: 'center' });
}
</script>

<template>
  <!-- method="post" keeps typed data out of the address bar even if scripts haven't loaded yet. -->
  <form
    method="post"
    novalidate
    @submit.prevent="onSubmit"
    @focusin.once="form.preload()"
    @focusin="prepareCaptcha"
  >
    <!-- Plain text only: with scripts on, a browser doesn't parse elements inside <noscript>. -->
    <noscript class="border-amber bg-amber-soft rounded-surface mb-6 block border p-4"
      >Za slanje ovog obrasca potrebno je da u pregledaču uključite JavaScript.</noscript
    >

    <div
      v-if="problems.length > 0 || form.message.value"
      ref="summary"
      tabindex="-1"
      role="alert"
      class="border-danger bg-danger-soft rounded-surface mb-8 border-2 p-5"
    >
      <template v-if="problems.length > 0">
        <p class="font-semibold">Proverite sledeće podatke:</p>
        <ul class="mt-2 list-disc space-y-1 pl-5">
          <li v-for="{ path, text } in problems" :key="path">
            <a
              :href="`#${fieldId(form.id, path)}`"
              class="text-danger underline underline-offset-4"
              @click.prevent="focusField(path)"
              >{{ text }}</a
            >
          </li>
        </ul>
      </template>
      <p v-else>{{ form.message.value }}</p>
    </div>

    <slot />
  </form>
</template>
