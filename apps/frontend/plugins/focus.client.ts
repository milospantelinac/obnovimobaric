/**
 * After a full page load the browser starts reading from the top. After a change inside the
 * application it wouldn't say anything, so focus moves to the new heading.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter();
  let previous = router.currentRoute.value.path;

  // Before the change, not after it: the next page may already have something to say.
  const { clear } = useNotice();
  router.beforeEach((to, from) => {
    if (to.path !== from.path) clear();
  });

  nuxtApp.hook('page:finish', () => {
    const { path } = router.currentRoute.value;
    if (path === previous) return;
    previous = path;
    requestAnimationFrame(() => {
      const target =
        document.querySelector<HTMLElement>('main h1') ?? document.getElementById('sadrzaj');
      if (!target) return;
      if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  });
});
