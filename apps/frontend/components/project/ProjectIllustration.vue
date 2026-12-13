<script setup lang="ts">
/**
 * Stands in for a photograph that the family hasn't added. It always says that it is a drawing, so
 * that nobody takes it for this family's house.
 */
const props = defineProps<{ slug: string; isCompleted?: boolean }>();
defineOptions({ inheritAttrs: false });

const source = computed(() => illustrationUrl(props.slug, props.isCompleted));
</script>

<template>
  <div class="relative">
    <img :src="source" alt="" width="1600" height="1200" decoding="async" v-bind="$attrs" />
    <p
      class="text-small bg-paper border-field rounded-control absolute bottom-3 left-3 border px-2.5 py-0.5"
    >
      Ilustracija<span class="sr-only">. Porodica nije dodala fotografiju.</span>
    </p>
  </div>
</template>
