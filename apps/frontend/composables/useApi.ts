import type { Api } from '~/services/api';

export function useApi(): Api {
  return useNuxtApp().$api;
}
