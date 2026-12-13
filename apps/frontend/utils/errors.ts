import type { ApiErrorBody } from '@obnovimo/shared';

/** The phrase in the first line of the HTTP answer. It never reaches people, only programs. */
const REASONS: Record<number, string> = {
  400: 'Bad Request',
  403: 'Forbidden',
  404: 'Not Found',
  410: 'Gone',
  429: 'Too Many Requests',
  503: 'Service Unavailable',
};

/** Turns a failed request for the main content of a page into the matching error page. */
export function toPageError(error: { statusCode?: number; message: string; data?: unknown }) {
  const body = error.data as ApiErrorBody | undefined;
  const statusCode = error.statusCode ?? 500;
  return createError({
    statusCode,
    statusMessage: REASONS[statusCode] ?? 'Internal Server Error',
    message: body?.message ?? error.message,
    data: { code: body?.code, requestId: body?.requestId },
    // In the browser only a "fatal" error opens the error page. On the server each one does, and a
    // "fatal" one would also leave a long message in the log for every address that doesn't exist.
    fatal: import.meta.client,
  });
}
