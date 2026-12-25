<script setup lang="ts">
/**
 * Stands in for a photograph that the family hasn't added. It always says that it is a drawing, so
 * that nobody takes it for this family's house.
 */
const props = defineProps<{
  slug: string;
  isCompleted?: boolean;
  /** Next to the text of a card on a phone, the drawing is as small as a stamp. */
  small?: boolean;
}>();
defineOptions({ inheritAttrs: false });

const source = computed(() => illustrationUrl(props.slug, props.isCompleted));
</script>

<template>
  <div class="relative">
    <img :src="source" alt="" width="1600" height="1200" decoding="async" v-bind="$attrs" />
    <p
      class="bg-paper border-field rounded-control absolute border"
      :class="
        small
          ? 'text-compact bottom-1.5 left-1.5 px-1.5 sm:bottom-2.5 sm:left-2.5 sm:px-2'
          : 'text-small bottom-3 left-3 px-2.5 py-0.5'
      "
    >
      Ilustracija<span class="sr-only">. Porodica nije dodala fotografiju.</span>
    </p>
  </div>
</template>
