<script setup lang="ts">
/**
 * Asks for a few words before something that somebody else will have to understand later: why a
 * delivery was withdrawn, why a project was returned.
 */
const props = withDefaults(
  defineProps<{
    title: string;
    label: string;
    hint?: string;
    confirmLabel: string;
    danger?: boolean;
    optional?: boolean;
    maxlength?: number;
    /** What the API calls this text, so that its message appears next to the field. */
    field?: string;
    /** A second field that only administrators see. */
    withNote?: boolean;
    /** What was written before, so that it can be corrected. */
    initial?: string;
    action: (reason: string, internalNote: string) => Promise<void>;
    /** Shown after it has been done. */
    done: string;
  }>(),
  { hint: undefined, maxlength: 1000, field: 'reason', initial: '' },
);
const emit = defineEmits<{ close: [] }>();

const notice = useNotice();
const isOpen = ref(true);
watch(isOpen, () => emit('close'));

const form = useForm({
  initial: () => ({ reason: props.initial, internalNote: '' }),
  submit: ({ reason, internalNote }) => props.action(reason, internalNote),
});

function onSent(): void {
  notice.success(props.done);
  isOpen.value = false;
}
</script>

<template>
  <UiDialog v-model="isOpen" :title="title" :dirty="form.isDirty.value">
    <div v-if="$slots.default" class="mb-6 space-y-3"><slot /></div>
    <UiForm :form="form" class="space-y-6" @sent="onSent">
      <UiTextarea
        v-model="form.values.reason"
        :name="field"
        :label="label"
        :hint="hint"
        :optional="optional"
        :rows="4"
        :maxlength="maxlength"
      />
      <UiTextarea
        v-if="withNote"
        v-model="form.values.internalNote"
        name="internalNote"
        label="Interna beleška"
        hint="Vide je samo administratori."
        optional
        :rows="2"
        :maxlength="1000"
      />
      <UiCaptcha />
      <div class="flex flex-col gap-3 sm:flex-row">
        <UiButton
          type="submit"
          :variant="danger ? 'danger' : 'primary'"
          :loading="form.isSubmitting.value"
          >{{ confirmLabel }}</UiButton
        >
        <UiButton variant="quiet" @click="isOpen = false">Odustani</UiButton>
      </div>
    </UiForm>
  </UiDialog>
</template>
