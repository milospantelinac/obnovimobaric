<script setup lang="ts">
/** Navigation between the parts of one area, such as the account or the administration. */
defineProps<{
  label: string;
  items: readonly {
    label: string;
    to: string;
    count?: number | undefined;
    /** For the first page of an area: its address is also the beginning of all the others. */
    exact?: boolean;
  }[];
}>();
const route = useRoute();

const isCurrent = (to: string, exact = false): boolean =>
  exact ? route.path === to : isWithin(route.path, to);
</script>

<template>
  <nav :aria-label="label" class="border-ink border-b-2">
    <ul class="-mx-2 flex flex-wrap">
      <li v-for="item in items" :key="item.to">
        <NuxtLink
          :to="item.to"
          :aria-current="isCurrent(item.to, item.exact) ? 'page' : undefined"
          class="group hover:text-forest aria-[current=page]:text-forest flex min-h-12 items-center gap-2 px-2 aria-[current=page]:font-bold sm:px-3"
        >
          <!-- Only the words are underlined, not the number next to them. -->
          <span
            class="underline-offset-8 group-hover:underline group-aria-[current=page]:underline group-aria-[current=page]:decoration-2"
            >{{ item.label }}</span
          >
          <span
            v-if="item.count"
            class="bg-forest figures text-small rounded-full px-2 leading-snug font-semibold text-white"
            >{{ item.count }}</span
          >
        </NuxtLink>
      </li>
      <slot />
    </ul>
  </nav>
</template>
