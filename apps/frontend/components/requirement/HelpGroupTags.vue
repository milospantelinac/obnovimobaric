<script setup lang="ts">
import { BrickWall, Construction, Hammer, HeartHandshake, PencilRuler, Truck } from '@lucide/vue';
import { HELP_GROUP_LABELS, HELP_GROUPS, type HelpGroup } from '@obnovimo/shared';

/** What somebody can help with, always in the same order and with the same icons. */
const props = defineProps<{ groups: readonly HelpGroup[] }>();

const ICONS: Record<HelpGroup, typeof Truck> = {
  MATERIAL: BrickWall,
  CRAFT: Hammer,
  TRANSPORT: Truck,
  MACHINERY: Construction,
  EXPERT: PencilRuler,
  VOLUNTEER: HeartHandshake,
};
const shown = computed(() => HELP_GROUPS.filter((group) => props.groups.includes(group)));
</script>

<template>
  <ul class="flex flex-wrap gap-2" aria-label="Vrsta pomoći">
    <li v-for="group in shown" :key="group">
      <UiTag :icon="ICONS[group]">{{ HELP_GROUP_LABELS[group] }}</UiTag>
    </li>
  </ul>
</template>
