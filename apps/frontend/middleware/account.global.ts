import { toApiError } from '~/services/http';

/**
 * Sends people to the sign-in page before they see an empty dashboard. This is only a courtesy: the
 * API checks every single request by itself.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server || !isPrivatePath(to.path)) return;

  const session = useSessionStore();
  try {
    await session.ensure();
  } catch (cause) {
    return abortNavigation(toPageError(toApiError(cause)));
  }

  if (!session.user) {
    return navigateTo({ path: '/prijava', query: { nastavi: to.fullPath } }, { replace: true });
  }
  if (to.path === '/nalog' && session.isAdmin) return navigateTo('/admin', { replace: true });
  if (isWithin(to.path, '/admin') && !session.isAdmin) {
    return abortNavigation(toPageError({ statusCode: 403, message: 'Nemate pristup.' }));
  }
});
