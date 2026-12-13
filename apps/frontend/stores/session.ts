import type { SessionUser, UserRole } from '@obnovimo/shared';
import { defineStore } from 'pinia';
import { toApiError } from '~/services/http';
import { mayHaveSession } from '~/services/session';

/**
 * Who is signed in. Filled only in the browser: pages rendered on the server are the same for
 * everybody.
 */
export const useSessionStore = defineStore('session', () => {
  const user = ref<SessionUser | null>(null);
  /** False until we know. Until then the header shows what it shows to a visitor. */
  const isKnown = ref(false);
  let loading: Promise<void> | null = null;

  const hasRole = (role: UserRole): boolean => user.value?.roles.includes(role) ?? false;
  const isAdmin = computed(() => hasRole('ADMIN'));

  function set(next: SessionUser | null): void {
    user.value = next;
    isKnown.value = true;
  }

  async function load(): Promise<void> {
    if (!mayHaveSession()) {
      set(null);
      return;
    }
    try {
      set(await useApi().auth.me());
    } catch (cause) {
      const error = toApiError(cause);
      // Without a connection we don't know. Saying "signed out" would be wrong.
      if (error.statusCode === 401) set(null);
      else throw error;
    }
  }

  /** Safe to call from several places at once. */
  function ensure(): Promise<void> {
    if (isKnown.value) return Promise.resolve();
    loading ??= load().finally(() => {
      loading = null;
    });
    return loading;
  }

  /** Leaves the private pages first, and takes everything they had loaded with them. */
  async function logout(): Promise<void> {
    await useApi().auth.logout();
    await navigateTo('/');
    set(null);
    clearNuxtData();
  }

  return { user, isKnown, isAdmin, hasRole, set, load, ensure, logout };
});
