/** Carries out what somebody pressed while the scripts were still loading. See build/early-script. */
export default defineNuxtPlugin((nuxtApp) => {
  function wake(): void {
    const root = document.documentElement;
    if (root.hasAttribute('data-ready')) return;
    root.setAttribute('data-ready', '');
    const button = document.querySelector<HTMLElement>('[data-waiting]');
    button?.removeAttribute('data-waiting');
    button?.click();
  }

  // After all components have been connected, also when the page turned out to be an error.
  nuxtApp.hook('app:suspense:resolve', () => {
    setTimeout(wake);
  });
  nuxtApp.hook('app:error', wake);
});
