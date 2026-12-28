<script setup lang="ts">
import type { OwnerRequirement } from '@obnovimo/shared';

defineProps<{ need: OwnerRequirement }>();
const { isArranging, canMark, setArranged } = useNeedArrangement();
</script>

<template>
  <button
    v-if="canMark(need) || need.markedArranged"
    type="button"
    class="link min-h-11"
    :disabled="isArranging"
    @click="setArranged(need, !need.markedArranged)"
  >
    {{ need.markedArranged ? 'Ipak nije dogovoreno' : 'Dogovoreno je'
    }}<span class="sr-only">: {{ need.title }}</span>
  </button>
</template>
