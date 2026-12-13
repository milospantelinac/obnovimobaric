import type { H3Event } from 'h3';

/** For the few server routes that read public data from the API. */
export function readPublicApi<T>(event: H3Event, path: string): Promise<T> {
  const address = getRequestHeader(event, 'x-forwarded-for') ?? event.node.req.socket.remoteAddress;
  return $fetch<T>(`${useRuntimeConfig(event).apiUrl}/api/v1${path}`, {
    headers: address ? { 'x-forwarded-for': address } : {},
    timeout: 10_000,
    retry: 1,
  });
}
