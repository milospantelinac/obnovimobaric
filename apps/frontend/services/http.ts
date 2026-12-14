import type { ApiErrorBody, ApiErrorDetail } from '@obnovimo/shared';
import { FetchError, ofetch } from 'ofetch';

const OFFLINE_MESSAGE =
  'Trenutno ne možemo da se povežemo sa serverom. Proverite internet vezu i pokušajte ponovo.';
const UNKNOWN_MESSAGE = 'Došlo je do greške. Pokušajte ponovo za nekoliko minuta.';

/** Every failed request ends as this error, with a message that can be shown as it is. */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly statusCode: number;
  /** Nuxt keeps `data` when it carries an error from the server to the browser. */
  readonly data: ApiErrorBody;

  constructor(body: ApiErrorBody) {
    super(body.message);
    this.statusCode = body.statusCode;
    this.data = body;
  }

  get code(): string {
    return this.data.code;
  }

  get details(): ApiErrorDetail[] {
    return this.data.errors ?? [];
  }
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ApiErrorBody).code === 'string' &&
    typeof (value as ApiErrorBody).message === 'string'
  );
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof FetchError) {
    if (isErrorBody(error.data)) return new ApiError(error.data);
    if (error.statusCode) return unexpectedStatus(error.statusCode);
    return new ApiError({ statusCode: 503, code: 'OFFLINE', message: OFFLINE_MESSAGE });
  }
  // A mistake in our own code. Without a trace nobody would ever find it.
  console.error(error);
  return new ApiError({ statusCode: 500, code: 'UNKNOWN', message: UNKNOWN_MESSAGE });
}

/** An answer that didn't come from our API, for example from nginx. */
function unexpectedStatus(statusCode: number): ApiError {
  const message =
    statusCode === 413
      ? 'Fajl je prevelik.'
      : statusCode === 429
        ? 'Previše zahteva za kratko vreme. Sačekajte minut i pokušajte ponovo.'
        : UNKNOWN_MESSAGE;
  return new ApiError({ statusCode, code: 'UNEXPECTED_RESPONSE', message });
}

export type QueryValue = string | number | boolean | readonly string[] | null | undefined;
export type Query = Record<string, QueryValue>;

/** Leaves out empty values and writes lists as "a,b", the same as in our shareable links. */
export function compactQuery(query: Query = {}): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') continue;
    const text = Array.isArray(value) ? value.join(',') : String(value);
    if (text !== '') result[key] = text;
  }
  return result;
}

export interface HttpOptions {
  baseUrl: string;
  /** Read for each request, because the CSRF token changes when a session starts. */
  headers: (method: string) => Record<string, string>;
  /** Tries to get a new access token. Answers whether the request is worth repeating. */
  renewSession?: () => Promise<boolean>;
  /** A solved CAPTCHA for one request. Only the browser has it, the server sends no forms. */
  captcha?: () => Promise<string>;
  /** What callers get instead of an `ApiError`. */
  asThrown?: (error: ApiError) => Error;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface HttpClient {
  /** For what forms send: the same, together with a solved CAPTCHA. */
  form: Pick<HttpClient, 'post' | 'put' | 'patch'>;
  get<T>(path: string, query?: Query): Promise<T>;
  post<T = void>(path: string, body?: object): Promise<T>;
  put<T = void>(path: string, body?: object): Promise<T>;
  patch<T = void>(path: string, body?: object): Promise<T>;
  delete<T = void>(path: string): Promise<T>;
  upload<T>(path: string, form: FormData, onProgress?: (share: number) => void): Promise<T>;
}

export function createHttpClient(options: HttpOptions): HttpClient {
  const asThrown = (cause: unknown): Error => {
    const error = toApiError(cause);
    return options.asThrown?.(error) ?? error;
  };

  async function withSession<T>(send: () => Promise<T>): Promise<T> {
    try {
      return await send();
    } catch (cause) {
      if (toApiError(cause).code === 'UNAUTHENTICATED' && (await options.renewSession?.())) {
        try {
          return await send();
        } catch (repeated) {
          throw asThrown(repeated);
        }
      }
      throw asThrown(cause);
    }
  }

  function request<T>(
    method: Method,
    path: string,
    { body, query, isForm = false }: { body?: object; query?: Query; isForm?: boolean } = {},
  ): Promise<T> {
    const send = async (withCaptcha: boolean): Promise<T> => {
      const captcha = withCaptcha ? await options.captcha?.() : undefined;
      return (await ofetch<T>(`${options.baseUrl}${path}`, {
        method,
        ...(body && { body }),
        ...(query && { query: compactQuery(query) }),
        headers: { ...options.headers(method), ...(captcha && { 'X-Captcha': captcha }) },
        credentials: 'same-origin',
        timeout: 20_000,
        // Only reading is repeated. Repeating a change could do it twice.
        retry: method === 'GET' ? 1 : 0,
        retryDelay: 500,
        retryStatusCodes: [502, 503, 504],
      })) as T;
    };

    return withSession(async () => {
      try {
        return await send(isForm);
      } catch (cause) {
        // Expired, for example while the phone was asleep. The API hasn't done anything yet.
        if (!options.captcha || toApiError(cause).code !== 'CAPTCHA_REQUIRED') throw cause;
        return send(true);
      }
    });
  }

  const changes = (isForm: boolean): HttpClient['form'] => ({
    // An empty object, because the API accepts only JSON.
    post: (path, body = {}) => request('POST', path, { body, isForm }),
    put: (path, body = {}) => request('PUT', path, { body, isForm }),
    patch: (path, body = {}) => request('PATCH', path, { body, isForm }),
  });

  return {
    ...changes(false),
    form: changes(true),
    get: (path, query) => request('GET', path, query && { query }),
    delete: (path) => request('DELETE', path),
    upload: (path, form, onProgress) =>
      withSession(() =>
        uploadForm(`${options.baseUrl}${path}`, form, options.headers('POST'), onProgress),
      ),
  };
}

/** `fetch` can't report how much has been sent, and on a slow connection that is what people need. */
function uploadForm<T>(
  url: string,
  form: FormData,
  headers: Record<string, string>,
  onProgress?: (share: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', url);
    request.responseType = 'json';
    request.timeout = 5 * 60_000;
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);

    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve(request.response as T);
      else if (isErrorBody(request.response)) reject(new ApiError(request.response));
      else reject(unexpectedStatus(request.status));
    };
    const offline = () =>
      reject(new ApiError({ statusCode: 503, code: 'OFFLINE', message: OFFLINE_MESSAGE }));
    request.onerror = offline;
    request.ontimeout = offline;
    request.send(form);
  });
}
