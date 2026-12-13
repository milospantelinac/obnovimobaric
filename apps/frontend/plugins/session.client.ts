/**
 * Finds out who is signed in after the page is shown. Visitors without a session cookie cause no
 * request at all.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const session = useSessionStore();
  const { currentRoute } = useRouter();

  // Signed out on another device, or the session has expired while a private page was open.
  watch(
    () => session.user,
    (user, previous) => {
      const { path, fullPath } = currentRoute.value;
      if (!user && previous && isPrivatePath(path)) {
        void navigateTo({ path: '/prijava', query: { nastavi: fullPath } });
      }
    },
  );

  // Not earlier: the layout may still be taking over the page that the server has drawn for a visitor.
  nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
    session.ensure().catch(() => undefined);
  });
});
