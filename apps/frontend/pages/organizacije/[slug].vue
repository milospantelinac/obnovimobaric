<script setup lang="ts">
import { ExternalLink, Mail, Phone } from '@lucide/vue';
import { formatDate, HELP_GROUP_LABELS, truncate } from '@obnovimo/shared';

const api = useApi();
const slug = routeParam('slug');
const { data, error } = await useAsyncData(`organization:${slug}`, () =>
  api.organizations.get(slug),
);
if (error.value) throw toPageError(error.value);
const organization = computed(() => data.value!);

/** "www.example.rs" instead of the whole address. */
const websiteName = computed(() =>
  organization.value.website?.replace(/^https?:\/\//, '').replace(/\/$/, ''),
);
const hasContact = computed(
  () =>
    organization.value.website ||
    organization.value.contactPhone ||
    organization.value.contactEmail,
);

usePageSeo(() => ({
  title: organization.value.name,
  description: truncate(
    `${organization.value.name}: ${organization.value.businessActivity}. ${organization.value.description ?? ''}`,
    160,
  ),
}));
</script>

<template>
  <div class="shell pt-6 lg:pt-8">
    <UiBreadcrumbs
      :items="[
        { label: 'Organizacije koje pomažu', to: '/organizacije' },
        { label: organization.name },
      ]"
    />
    <header class="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
      <OrganizationLogo :organization="organization" class="h-24 w-24 sm:h-28 sm:w-28" />
      <div>
        <h1 class="text-h1 font-extrabold" tabindex="-1">{{ organization.name }}</h1>
        <p class="text-lead text-ink-soft mt-2">{{ organization.businessActivity }}</p>
      </div>
    </header>

    <div class="mt-10 grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_20rem]">
      <div class="min-w-0 space-y-12">
        <p v-if="organization.description" class="user-text max-w-(--container-text)">
          {{ organization.description }}
        </p>
        <section v-if="organization.confirmedContributions.length > 0" aria-labelledby="help-title">
          <h2 id="help-title" class="text-h2">Potvrđena pomoć</h2>
          <p class="text-ink-soft mt-2">Samo ono za šta su porodice potvrdile da je stiglo.</p>
          <ul class="border-ink mt-5 border-t-2">
            <li
              v-for="(item, index) in organization.confirmedContributions"
              :key="index"
              class="border-rule border-b py-4"
            >
              <p class="font-semibold">{{ item.title }}</p>
              <p class="text-ink-soft">
                <NuxtLink :to="`/projekti/${item.projectSlug}`" class="link">{{
                  item.projectTitle
                }}</NuxtLink>,
                <time :datetime="item.confirmedAt">{{ formatDate(item.confirmedAt) }}</time>
              </p>
            </li>
          </ul>
        </section>
      </div>

      <aside class="space-y-8">
        <section aria-labelledby="types-title">
          <h2 id="types-title" class="text-h4">Čime pomaže</h2>
          <ul class="mt-2">
            <li v-for="type in organization.assistanceTypes" :key="type" class="py-1">
              {{ HELP_GROUP_LABELS[type] }}
            </li>
          </ul>
        </section>
        <section v-if="hasContact" aria-labelledby="organization-contact-title">
          <h2 id="organization-contact-title" class="text-h4">Kontakt</h2>
          <ul class="mt-1">
            <li v-if="organization.contactPhone">
              <a
                :href="`tel:${organization.contactPhone}`"
                class="link flex min-h-11 items-center gap-2.5"
              >
                <Phone :size="18" class="shrink-0" aria-hidden="true" />
                {{ organization.contactPhoneDisplay }}
              </a>
            </li>
            <li v-if="organization.contactEmail">
              <a
                :href="`mailto:${organization.contactEmail}`"
                class="link flex min-h-11 items-center gap-2.5 break-long"
              >
                <Mail :size="18" class="shrink-0" aria-hidden="true" />
                {{ organization.contactEmail }}
              </a>
            </li>
            <li v-if="organization.website">
              <a
                :href="organization.website"
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
                class="link flex min-h-11 items-center gap-2.5 break-long"
              >
                <ExternalLink :size="18" class="shrink-0" aria-hidden="true" />
                {{ websiteName }}<span class="sr-only"> (otvara se u novoj kartici)</span>
              </a>
            </li>
          </ul>
        </section>
        <p class="text-small">
          <NuxtLink
            :to="{ path: '/prijava-zloupotrebe', query: { organizacija: organization.slug } }"
            class="link"
            >Prijavite problem sa ovom organizacijom</NuxtLink
          >
        </p>
      </aside>
    </div>
  </div>
</template>
