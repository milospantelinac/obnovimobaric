interface PageSeo {
  title: string;
  description: string;
  /** Absolute path on this site. The default picture is a drawing, never a photograph. */
  image?: string | undefined;
  imageAlt?: string | undefined;
  type?: 'website' | 'article';
  /** For pages that make no sense in search results: sign-in, dashboard, search with filters. */
  noindex?: boolean;
  /** Parts of the query that really change the page, for example the page number. */
  canonicalQuery?: Record<string, string | undefined>;
}

/** Title, description, address and preview picture. Never contains contact details. */
export function usePageSeo(input: MaybeRefOrGetter<PageSeo>): void {
  const route = useRoute();
  const { siteUrl } = useRuntimeConfig().public;
  const { initiative } = useAppConfig();
  const seo = computed(() => toValue(input));
  // Read once: during navigation the route already belongs to the next page.
  const path = route.path;

  const url = computed(() => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(seo.value.canonicalQuery ?? {})) {
      if (value) query.set(key, value);
    }
    const suffix = query.toString();
    return `${siteUrl}${path === '/' ? '/' : path.replace(/\/$/, '')}${suffix ? `?${suffix}` : ''}`;
  });
  const title = computed(() =>
    seo.value.title.includes(initiative.name)
      ? seo.value.title
      : `${seo.value.title} | ${initiative.name}`,
  );
  const image = computed(() => `${siteUrl}${seo.value.image ?? '/share.png'}`);

  useSeoMeta({
    title,
    description: () => seo.value.description,
    ogTitle: () => seo.value.title,
    ogDescription: () => seo.value.description,
    ogType: () => seo.value.type ?? 'website',
    ogUrl: url,
    ogImage: image,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageAlt: () =>
      seo.value.imageAlt ?? 'Crtež kuće sa označenim materijalom koji je potreban za obnovu',
    ogSiteName: initiative.name,
    ogLocale: 'sr_RS',
    twitterCard: 'summary_large_image',
    robots: () => (seo.value.noindex ? 'noindex' : undefined),
  });
  useHead({
    link: [{ rel: 'canonical', href: () => url.value }],
  });
}

/** Structured data. `<` is escaped so that no text can close the script element. */
export function useStructuredData(data: MaybeRefOrGetter<Record<string, unknown>>): void {
  useHead({
    script: [
      {
        type: 'application/ld+json',
        innerHTML: () =>
          JSON.stringify({ '@context': 'https://schema.org', ...toValue(data) }).replace(
            /</g,
            '\\u003c',
          ),
      },
    ],
  });
}
