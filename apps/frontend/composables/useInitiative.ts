import type { InitiativeInfo } from '@obnovimo/shared';

/** Settlements, and whether the data on this site is made up. Asked once for each rendered page. */
export function useInitiative() {
  const api = useApi();
  return useAsyncData<InitiativeInfo | null>(
    'initiative',
    () => api.initiative().catch(() => null),
    { default: () => null, getCachedData: (key, app) => app.payload.data[key] ?? undefined },
  );
}
