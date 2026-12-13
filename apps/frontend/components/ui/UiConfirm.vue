<script setup lang="ts">
/** Asks before something that can't be undone or that other people will see. */
defineProps<{
  title: string;
  confirmLabel: string;
  danger?: boolean;
  running?: boolean;
}>();
const isOpen = defineModel<boolean>({ required: true });
const emit = defineEmits<{ confirm: [] }>();
</script>

<template>
  <UiDialog v-model="isOpen" :title="title">
    <div class="space-y-4"><slot /></div>
    <div class="mt-8 flex flex-col gap-3 sm:flex-row">
      <UiButton
        :variant="danger ? 'danger' : 'primary'"
        :loading="running ?? false"
        @click="emit('confirm')"
      >
        {{ confirmLabel }}
      </UiButton>
      <UiButton variant="quiet" @click="isOpen = false">Odustani</UiButton>
    </div>
  </UiDialog>
</template>
