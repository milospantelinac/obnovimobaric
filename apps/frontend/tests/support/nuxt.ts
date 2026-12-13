import { defineComponent, h, type PropType, reactive, type Ref, ref } from 'vue';

/** The small part of Nuxt that components and composables use, without a server or a router. */

interface Location {
  path?: string;
  query?: Record<string, string>;
}

interface TestApp {
  /** Whatever a test puts here is what `useApi()` returns. */
  $api: Record<string, unknown>;
  isHydrating: boolean;
}
const app: TestApp = { $api: {}, isHydrating: false };
export const useNuxtApp = (): TestApp => app;

export const route = reactive({ path: '/', query: {} as Record<string, string | string[]> });
export const useRoute = () => route;

export const visited: unknown[] = [];
export const navigateTo = (to: unknown): void => {
  visited.push(to);
};

export const runtimeConfig = {
  apiUrl: 'http://api.test',
  public: { siteUrl: 'https://obnova.test', contactEmail: '', repositoryUrl: '', operatorName: '' },
};
export const useRuntimeConfig = () => runtimeConfig;

const states = new Map<string, Ref<unknown>>();
export function useState<T>(key: string, initial: () => T): Ref<T> {
  if (!states.has(key)) states.set(key, ref(initial()));
  return states.get(key) as Ref<T>;
}

/** Every test starts from nothing. */
export function resetNuxt(): void {
  app.$api = {};
  app.isHydrating = false;
  route.path = '/';
  route.query = {};
  visited.length = 0;
  states.clear();
}

export const NuxtLink = defineComponent({
  props: { to: { type: [String, Object] as PropType<string | Location>, required: true } },
  setup(props, { slots }) {
    return () => {
      const { path = '', query = {} } =
        typeof props.to === 'string' ? { path: props.to } : props.to;
      const search = new URLSearchParams(query).toString();
      return h('a', { href: search ? `${path}?${search}` : path }, slots.default?.());
    };
  },
});
