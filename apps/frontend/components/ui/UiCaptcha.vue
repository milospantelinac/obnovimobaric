<script setup lang="ts">
import { LoaderCircle, ShieldAlert, ShieldCheck } from '@lucide/vue';
import { captchaState, type CaptchaState } from '~/services/captcha';

/**
 * Stands above the button of every form. The browser solves the task by itself, see
 * services/captcha.ts, so there is nothing to click, to read or to recognize. Screen readers don't
 * announce the changes: nobody has to do anything about them.
 */
const TEXTS: Record<CaptchaState, string> = {
  idle: 'Provera da niste robot obavlja se sama.',
  working: 'Proveravamo da niste robot…',
  done: 'Provereno: niste robot.',
  failed: 'Provera nije uspela. Ponovićemo je kada pošaljete obrazac.',
};
const ICONS = { idle: ShieldCheck, working: LoaderCircle, done: ShieldCheck, failed: ShieldAlert };
</script>

<template>
  <div class="border-rule rounded-surface flex items-center gap-3 border bg-white px-4 py-3">
    <component
      :is="ICONS[captchaState]"
      :size="24"
      class="shrink-0"
      :class="{
        'text-ink-soft': captchaState === 'idle' || captchaState === 'working',
        'animate-spin': captchaState === 'working',
        'text-forest': captchaState === 'done',
        'text-amber': captchaState === 'failed',
      }"
      aria-hidden="true"
    />
    <p class="text-small min-w-0">{{ TEXTS[captchaState] }}</p>
  </div>
</template>
