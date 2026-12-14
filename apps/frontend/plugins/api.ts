import { createApi } from '~/services/api';
import { takeCaptcha } from '~/services/captcha';
import { createHttpClient, type HttpOptions } from '~/services/http';
import { csrfToken, mayHaveSession, renewSession } from '~/services/session';

/**
 * One client for the server and the browser.
 *
 * The server reads only public data and never forwards cookies, so a rendered page can't contain
 * anything about the person who asked for it. It does forward the visitor's address, otherwise the
 * API would count all visitors as one and slow everybody down.
 */
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig();

  const options: HttpOptions = import.meta.server
    ? { baseUrl: `${config.apiUrl}/api/v1`, headers: forwardedHeaders(), asThrown: asPageError() }
    : {
        baseUrl: '/api/v1',
        headers: (method): Record<string, string> => {
          const token = method === 'GET' ? null : csrfToken();
          return token ? { 'X-CSRF-Token': token } : {};
        },
        captcha: takeCaptcha,
        renewSession: async () => {
          if (await renewSession('/api/v1')) return true;
          // The server removes the cookies when a session is really over. If they are still here, it
          // was only the connection.
          if (!mayHaveSession()) useSessionStore().set(null);
          return false;
        },
      };

  return { provide: { api: createApi(createHttpClient(options)) } };
});

/**
 * While a page is rendered, a production build turns every error that Nuxt didn't make itself into
 * "500 Internal Server Error". Ours say "404" or "410", and their texts are written for people.
 */
function asPageError(): HttpOptions['asThrown'] {
  const requestId = useRequestHeader('x-request-id');
  return ({ statusCode, message, data }) => {
    // The number is also in the logs of nginx and of the API, together with the address.
    if (statusCode >= 500) console.error(`[api] ${statusCode} ${data.code}, request ${requestId}`);
    return createError({ statusCode, message, data: { requestId, ...data } });
  };
}

function forwardedHeaders(): HttpOptions['headers'] {
  const incoming = useRequestHeaders(['x-forwarded-for', 'x-request-id', 'user-agent']);
  const address = incoming['x-forwarded-for'] ?? useRequestEvent()?.node.req.socket.remoteAddress;
  const headers: Record<string, string> = {
    ...(address && { 'x-forwarded-for': address }),
    ...(incoming['x-request-id'] && { 'x-request-id': incoming['x-request-id'] }),
    ...(incoming['user-agent'] && { 'user-agent': incoming['user-agent'] }),
  };
  return () => headers;
}
