<script setup lang="ts">
import { LIMITS, REPORT_REASON_LABELS, REPORT_REASONS, type ReportReason } from '@obnovimo/shared';

const api = useApi();
const route = useRoute();
const projectSlug = computed(() => firstQueryValue(route.query.projekat) || null);
const organizationSlug = computed(() => firstQueryValue(route.query.organizacija) || null);
const providerId = computed(
  () => /^[0-9a-f-]{36}$/i.exec(firstQueryValue(route.query.ponuda))?.[0] ?? null,
);
const isSpecific = computed(() =>
  Boolean(projectSlug.value || organizationSlug.value || providerId.value),
);

/** The name, so that people can see whether they are reporting the right page. */
const { data: subject } = await useAsyncData(
  'report-subject',
  async () => {
    const name = projectSlug.value
      ? api.projects.get(projectSlug.value).then(({ title }) => title)
      : organizationSlug.value
        ? api.organizations.get(organizationSlug.value).then((organization) => organization.name)
        : providerId.value
          ? api.providers.get(providerId.value).then((provider) => provider.name)
          : null;
    return (await name?.catch(() => null)) ?? null;
  },
  { watch: [projectSlug, organizationSlug, providerId] },
);

const isSent = ref(false);
const form = useForm({
  initial: () => ({
    reason: null as ReportReason | null,
    description: '',
    contact: '',
    trap: '',
  }),
  schema: () => import('@obnovimo/shared/schemas').then((module) => module.reportSchema),
  submit: (values) =>
    api.report({
      ...values,
      reason: values.reason!,
      projectSlug: projectSlug.value,
      organizationSlug: organizationSlug.value,
      providerId: providerId.value,
    }),
});
const reasons = REPORT_REASONS.map((value) => ({ value, label: REPORT_REASON_LABELS[value] }));

usePageSeo({
  title: 'Prijava zloupotrebe',
  description:
    'Prijavite ako neko traži novac, objavljuje tuđe podatke ili poziva na opasan rad. Ne morate da ostavite ime.',
  noindex: isSpecific.value,
});
</script>

<template>
  <div>
    <SitePageHeader title="Prijava zloupotrebe" :crumbs="[{ label: 'Prijava zloupotrebe' }]">
      Neko traži novac, objavljuje tuđe podatke ili nešto ne deluje istinito? Javite nam.
    </SitePageHeader>

    <div class="shell">
      <div class="max-w-(--container-form)">
        <div v-if="isSent" role="status">
          <UiAlert tone="success" title="Prijava je primljena">
            Hvala. Pregledaćemo je i, ako je potrebno, odmah sakriti sporan sadržaj.
          </UiAlert>
          <UiButton to="/" variant="secondary" class="mt-6">Početna strana</UiButton>
        </div>

        <template v-else>
          <UiAlert tone="warning" class="mb-7">
            Ako je neko u neposrednoj opasnosti, ne čekajte nas. Pozovite
            <a href="tel:193" class="link">193</a> (vatrogasci),
            <a href="tel:194" class="link">194</a> (hitna pomoć) ili
            <a href="tel:192" class="link">192</a> (policija).
          </UiAlert>

          <div v-if="isSpecific" class="border-rule rounded-surface mb-7 border bg-white p-4">
            <p class="text-small text-ink-soft">
              Prijava se odnosi na
              {{ projectSlug ? 'projekat' : organizationSlug ? 'organizaciju' : 'ponudu pomoći' }}
            </p>
            <p class="font-semibold">
              {{ subject ?? projectSlug ?? organizationSlug ?? 'sa javnog spiska' }}
            </p>
            <NuxtLink to="/prijava-zloupotrebe" class="link text-small inline-block py-2"
              >Prijavljujem nešto drugo</NuxtLink
            >
          </div>

          <UiForm :form="form" class="space-y-6" @sent="isSent = true">
            <UiTrap v-model="form.values.trap" />
            <UiChoices
              v-model="form.values.reason"
              name="reason"
              legend="Šta se dešava?"
              :options="reasons"
            />
            <UiTextarea
              v-model="form.values.description"
              name="description"
              label="Opišite šta ste primetili"
              :hint="
                isSpecific
                  ? 'Što konkretnije, to ćemo brže moći da proverimo.'
                  : 'Navedite i na koji projekat ili poruku se odnosi.'
              "
              :maxlength="LIMITS.longText.max"
            />
            <UiInput
              v-model="form.values.contact"
              name="contact"
              label="Vaš kontakt"
              hint="Samo ako želite da Vam se javimo. Vide ga isključivo administratori."
              optional
              :maxlength="150"
            />
            <UiCaptcha />
            <UiButton type="submit" size="lg" block :loading="form.isSubmitting.value">
              Pošalji prijavu
            </UiButton>
          </UiForm>
        </template>
      </div>
    </div>
  </div>
</template>
