/**
 * The secret part of a link from an e-mail. It stands after "#", so browsers never send it to a
 * server and it can't end up in a log. Once read, it leaves the address bar and stays only with this
 * entry of the history: a phone loads the page again when somebody comes back from another app.
 */
export function useLinkToken() {
  const router = useRouter();
  const token = ref('');
  const isReady = ref(false);

  async function read(): Promise<void> {
    const value = window.location.hash.slice(1);
    if (value) {
      // Through the router, which would otherwise write the old address back on the way to another page.
      const { path, query } = router.currentRoute.value;
      await router.replace({ path, query, state: { linkToken: value } });
    }
    const kept: unknown = window.history.state?.linkToken;
    token.value = value || (typeof kept === 'string' ? kept : '');
    isReady.value = true;
  }

  /** After the link has done its work, so that loading the page again doesn't offer it once more. */
  function forget(): void {
    window.history.replaceState({ ...window.history.state, linkToken: '' }, '');
  }

  onMounted(() => {
    void read();
    window.addEventListener('hashchange', read);
  });
  onBeforeUnmount(() => window.removeEventListener('hashchange', read));

  return { token, isReady, forget };
}
