<script setup lang="ts">
import type { LoginInput } from '@obnovimo/shared/schemas';

const api = useApi();
const route = useRoute();
const session = useSessionStore();

const form = useForm<LoginInput>({
  initial: () => ({ email: '', password: '' }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.loginSchema),
  submit: async (values) => {
    session.set(await api.auth.login(values));
  },
});

/** Back to the page that asked for a sign-in, or to the person's own start page. */
const proceed = (): Promise<unknown> =>
  Promise.resolve(
    navigateTo(safeReturnPath(route.query.nastavi, session.isAdmin ? '/admin' : '/nalog'), {
      replace: true,
    }),
  );

onMounted(async () => {
  await session.ensure().catch(() => undefined);
  if (session.user) await proceed();
});

usePageSeo({
  title: 'Prijava',
  description: 'Prijavite se na svoj nalog.',
  noindex: true,
});
</script>

<template>
  <div>
    <SitePageHeader title="Prijava" :crumbs="[{ label: 'Prijava' }]" />
    <div class="shell grid gap-x-20 gap-y-12 lg:grid-cols-[minmax(0,30rem)_minmax(0,24rem)]">
      <div>
        <UiAlert v-if="route.query.nastavi" class="mb-7">
          Za ovu stranicu potrebno je da se prijavite.
        </UiAlert>
        <UiForm :form="form" class="space-y-6" @sent="proceed">
          <UiInput
            v-model="form.values.email"
            name="email"
            type="email"
            label="E-pošta"
            autocomplete="username"
          />
          <div>
            <UiPassword
              v-model="form.values.password"
              name="password"
              label="Lozinka"
              autocomplete="current-password"
            />
            <NuxtLink to="/zaboravljena-lozinka" class="link mt-1 inline-flex min-h-11 items-center"
              >Zaboravili ste lozinku?</NuxtLink
            >
          </div>
          <UiCaptcha />
          <UiButton type="submit" size="lg" block :loading="form.isSubmitting.value">
            Prijavi se
          </UiButton>
        </UiForm>
      </div>

      <section
        aria-labelledby="new-title"
        class="border-ink rounded-surface self-start border-2 bg-white p-6"
      >
        <h2 id="new-title" class="text-h3">Nemate nalog?</h2>
        <p class="text-ink-soft mt-2">
          Napravite ga ako tražite pomoć, nudite materijal, rad ili prevoz, ili želite da pratite
          svoje ponude. Za pomoć jednoj porodici nalog nije potreban.
        </p>
        <UiButton
          :to="{ path: '/registracija', query: route.query }"
          variant="secondary"
          size="lg"
          block
          class="mt-5"
          >Napravi nalog</UiButton
        >
      </section>
    </div>
  </div>
</template>
