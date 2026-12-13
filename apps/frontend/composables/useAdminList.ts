import type { Paginated } from '@obnovimo/shared';
import type { Query } from '~/services/http';

/**
 * A list in the administration. The filters and the page are in the address, so a colleague can be
 * sent a link to exactly the same list.
 */
export async function useAdminList<T>(
  name: string,
  filters: readonly string[],
  load: (query: Query) => Promise<Paginated<T>>,
) {
  const route = useRoute();
  const query = computed(() => apiQuery(readFilters(route.query, filters), route.query));
  const { data, error, status, refresh } = await useAsyncData(
    `admin-${name}`,
    () => load(query.value),
    { watch: [query] },
  );

  return {
    list: data,
    error,
    isPending: computed(() => status.value === 'pending' && !data.value),
    /** After a decision: the list, and the numbers in the navigation. */
    reload: async () => {
      await Promise.all([refresh(), refreshNuxtData('admin-overview')]);
    },
  };
}
