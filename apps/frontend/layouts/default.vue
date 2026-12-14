<template>
  <div class="flex min-h-screen flex-col">
    <a
      href="#sadrzaj"
      class="bg-forest-dark sr-only z-50 px-5 py-3 font-semibold text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >Pređi na sadržaj</a
    >
    <SiteLoading />
    <SiteDemoBanner />
    <SiteHeader />
    <main id="sadrzaj" tabindex="-1" class="flex-1">
      <slot />
    </main>
    <SiteFooter />
    <SiteCookieNotice />
    <UiNotice />
  </div>
</template>
