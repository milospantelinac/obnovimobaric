import type { VisitInput } from '@obnovimo/shared/schemas';

/** What other sites add to a link. It stays also when their application hides where people came from. */
const CLICK_MARKS = ['fbclid', 'gclid', 'ttclid', 'igshid', 'igsh'] as const;

/**
 * Tells our own server that a public page was opened, for the statistics of the administrators.
 * Nothing is stored in the browser and nothing is sent to anybody else.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const api = useApi();
  const router = useRouter();
  const error = useError();
  let last = '';

  function tell(origin: Omit<VisitInput, 'path'> = {}): void {
    const { path } = router.currentRoute.value;
    if (path === last || error.value) return;
    last = path;
    if (isPrivatePath(path)) return;
    // Nobody should notice if it fails.
    api.visit({ path: path.slice(0, 300), ...origin }).catch(() => undefined);
  }

  nuxtApp.hook('app:mounted', () => {
    tell(originOf(document.referrer, window.location));
    router.afterEach((_to, _from, failure) => {
      if (!failure) tell();
    });
  });
});

function originOf(
  referrer: string,
  { host, search }: Pick<Location, 'host' | 'search'>,
): Omit<VisitInput, 'path'> {
  const query = new URLSearchParams(search);
  const campaign = query.get('utm_source') || CLICK_MARKS.find((mark) => query.has(mark));
  let from = '';
  try {
    from = new URL(referrer).host;
  } catch {
    // Opened directly, or the other site doesn't say.
  }
  return {
    ...(from && from !== host && { referrer: from }),
    ...(campaign && { campaign: campaign.slice(0, 60) }),
  };
}
