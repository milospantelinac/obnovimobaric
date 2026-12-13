import type { InjectionKey } from 'vue';

/** Inside filters nothing is required, so "(nije obavezno)" next to every label would be noise. */
export const FILTER_KEY: InjectionKey<boolean> = Symbol('filter');

/**
 * A filter form that also works without JavaScript: it is an ordinary GET form, and the choices are
 * read back from the address.
 */
export function useFilterForm<Key extends string>(keys: readonly Key[]) {
  const route = useRoute();
  const applied = computed(() => readFilters(route.query, keys));
  const draft = reactive({ ...applied.value }) as Record<Key, string>;
  keepEarlyInput(draft, (name) => document.querySelector(`form[method="get"] [name="${name}"]`));
  watch(applied, (next) => Object.assign(draft, next));

  const activeCount = computed(
    () => keys.filter((key) => key !== 'sort' && applied.value[key] !== '').length,
  );

  function apply(): void {
    const query = Object.fromEntries(
      Object.entries<string>(draft).filter(([, value]) => value !== ''),
    );
    void navigateTo({ path: route.path, query });
  }

  return { applied, draft, activeCount, apply };
}
