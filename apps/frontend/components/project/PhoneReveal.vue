<script setup lang="ts">
import { MessageCircle, Phone } from '@lucide/vue';
import type { ContactMethod, RevealedContact } from '@obnovimo/shared';

/** A button that asks for a phone number, and then calls it. */
const props = defineProps<{
  contactId: string;
  label: string;
  /** Said after the label to screen readers, where several such buttons follow each other. */
  name?: string;
  methods: readonly ContactMethod[];
  load: () => Promise<RevealedContact>;
}>();

const { contact, error, isLoading, reveal } = useContact(props.contactId, props.load);
const callLink = useTemplateRef<HTMLAnchorElement>('call-link');

async function call(): Promise<void> {
  const revealed = await reveal();
  if (!revealed) return;
  await nextTick();
  callLink.value?.focus();
  // On a phone one tap is enough. If the browser doesn't allow it, the number is already visible.
  if (window.matchMedia('(pointer: coarse)').matches) {
    window.location.href = `tel:${revealed.phone}`;
  }
}

const otherWays = computed(() => {
  const phone = contact.value?.phone;
  if (!phone) return [];
  const links: Partial<Record<ContactMethod, { label: string; href: string }>> = {
    SMS: { label: 'Pošaljite SMS', href: `sms:${phone}` },
    VIBER: { label: 'Viber', href: `viber://chat?number=${encodeURIComponent(phone)}` },
    WHATSAPP: { label: 'WhatsApp', href: `https://wa.me/${phone.slice(1)}` },
  };
  return props.methods.flatMap((method) => links[method] ?? []);
});
</script>

<template>
  <div>
    <UiButton v-if="!contact" size="lg" block :loading="isLoading" @click="call">
      <template #icon><Phone :size="22" aria-hidden="true" /></template>
      {{ label }}<span v-if="name" class="sr-only">: {{ name }}</span>
    </UiButton>
    <div v-else class="space-y-3">
      <a
        ref="call-link"
        :href="`tel:${contact.phone}`"
        class="rounded-control bg-forest hover:bg-forest-dark flex min-h-14 flex-col items-center justify-center px-5 py-3 text-center font-semibold text-white"
      >
        <span class="flex items-center gap-2.5">
          <Phone :size="22" aria-hidden="true" /> {{ label }}
        </span>
        <span class="font-display figures text-h3 font-extrabold">{{ contact.phoneDisplay }}</span>
      </a>
      <UiCopy :text="contact.phoneDisplay" label="Kopiraj broj" />
      <ul v-if="otherWays.length > 0" class="flex flex-wrap gap-x-5">
        <li v-for="way in otherWays" :key="way.label">
          <a
            :href="way.href"
            rel="noopener"
            class="link flex min-h-11 items-center gap-2 font-semibold"
          >
            <MessageCircle :size="18" aria-hidden="true" /> {{ way.label }}
          </a>
        </li>
      </ul>
    </div>
    <p v-if="error" role="alert" class="text-danger mt-3">{{ error }}</p>
    <!-- Plain text only: with scripts on, a browser doesn't parse elements inside <noscript>. -->
    <noscript class="mt-3 block"
      >Za prikaz broja telefona uključite JavaScript u pregledaču.</noscript
    >
  </div>
</template>
