<script setup lang="ts">
import { NuxtLink } from '#components';
import { LoaderCircle } from '@lucide/vue';
import type { RouteLocationRaw } from 'vue-router';

const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'quiet' | 'danger' | 'inverse';
    size?: 'md' | 'lg';
    to?: RouteLocationRaw | undefined;
    href?: string | undefined;
    type?: 'button' | 'submit';
    loading?: boolean;
    block?: boolean;
  }>(),
  { variant: 'primary', size: 'md', to: undefined, href: undefined, type: 'button' },
);

const VARIANTS = {
  primary: 'border-forest bg-forest text-white hover:border-forest-dark hover:bg-forest-dark',
  secondary: 'border-forest bg-transparent text-forest hover:bg-sage',
  quiet: 'border-transparent text-forest underline underline-offset-4 hover:bg-sage',
  danger: 'border-danger bg-transparent text-danger hover:bg-danger hover:text-white',
  inverse: 'border-white bg-white text-forest-dark hover:border-sage hover:bg-sage',
};
const SIZES = { md: 'min-h-12 px-5 py-2.5', lg: 'min-h-14 px-6 py-3 text-lead sm:px-7' };

const element = computed(() => (props.to ? NuxtLink : props.href ? 'a' : 'button'));
const attributes = computed(() =>
  props.to
    ? { to: props.to }
    : props.href
      ? { href: props.href }
      : // Not `disabled`: that would throw keyboard users out of the button while it works.
        { type: props.type, 'aria-disabled': props.loading || undefined },
);

function onClick(event: MouseEvent): void {
  if (!props.loading) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}
</script>

<template>
  <component
    :is="element"
    v-bind="attributes"
    class="rounded-control inline-flex items-center justify-center gap-2.5 border-2 text-center leading-snug font-semibold transition-colors duration-100 disabled:opacity-60"
    :class="[VARIANTS[variant], SIZES[size], { 'w-full': block, 'cursor-progress': loading }]"
    @click.capture="onClick"
  >
    <LoaderCircle v-if="loading" :size="20" class="shrink-0 animate-spin" aria-hidden="true" />
    <slot v-else name="icon" />
    <slot />
  </component>
</template>
