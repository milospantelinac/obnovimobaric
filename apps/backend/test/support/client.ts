import type { ApiErrorBody } from '@obnovimo/shared';
import type { Contract } from './contract.js';

export interface ClientResponse<T> {
  status: number;
  headers: Headers;
  body: T;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface Options {
  body?: unknown;
  form?: FormData;
  headers?: Record<string, string>;
}

/** A response with an unexpected status. Its message says what the API answered. */
export class UnexpectedStatus extends Error {
  constructor(
    request: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`${request} answered ${status}: ${JSON.stringify(body)}`);
  }
}

/** Behaves like a browser tab on our site: keeps cookies, sends Origin and the CSRF header. */
export class Client {
  readonly cookies = new Map<string, string>();

  constructor(
    private readonly baseUrl: string,
    private readonly contract: Contract,
    private readonly origin: string,
    /** Each client has its own address, so that rate limits of one don't affect another. */
    private readonly address: string,
  ) {}

  async request<T = unknown>(
    method: Method,
    path: string,
    { body, form, headers = {} }: Options = {},
  ): Promise<ClientResponse<T>> {
    const url = `${this.baseUrl}/api/v1${path}`;
    const csrf = this.cookies.get('ob_csrf');
    const response = await fetch(url, {
      method,
      headers: {
        'X-Forwarded-For': this.address,
        ...(this.cookies.size > 0 ? { Cookie: this.cookieHeader() } : {}),
        ...(method === 'GET' ? {} : { Origin: this.origin }),
        ...(csrf && method !== 'GET' ? { 'X-CSRF-Token': decodeURIComponent(csrf) } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(form ? { body: form } : body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    this.storeCookies(response.headers);

    const isJson = response.headers.get('content-type')?.startsWith('application/json');
    const parsed: unknown = isJson
      ? await response.json()
      : response.status === 204
        ? undefined
        : Buffer.from(await response.arrayBuffer());
    if (isJson || response.status === 204)
      this.contract.check(method, url, response.status, parsed);
    return { status: response.status, headers: response.headers, body: parsed as T };
  }

  async get<T>(path: string): Promise<T> {
    return this.expectSuccess<T>('GET', path);
  }

  async post<T = void>(path: string, body?: unknown): Promise<T> {
    return this.expectSuccess<T>('POST', path, { body });
  }

  async put<T = void>(path: string, body: unknown): Promise<T> {
    return this.expectSuccess<T>('PUT', path, { body });
  }

  async patch<T = void>(path: string, body: unknown): Promise<T> {
    return this.expectSuccess<T>('PATCH', path, { body });
  }

  async delete<T = void>(path: string): Promise<T> {
    return this.expectSuccess<T>('DELETE', path);
  }

  async upload<T>(path: string, file: Buffer, fields: Record<string, string> = {}): Promise<T> {
    return this.expectSuccess<T>('POST', path, { form: toForm(file, fields) });
  }

  /** For requests that should fail. Returns the status and the error. */
  async failing(
    method: Method,
    path: string,
    body?: unknown,
  ): Promise<{ status: number } & ApiErrorBody> {
    const response = await this.request<ApiErrorBody>(method, path, { body });
    if (response.status < 400) throw new Error(`${method} ${path} should have failed`);
    return { ...response.body, status: response.status };
  }

  private async expectSuccess<T>(method: Method, path: string, options?: Options): Promise<T> {
    const response = await this.request<T>(method, path, options);
    if (response.status >= 400) {
      throw new UnexpectedStatus(`${method} ${path}`, response.status, response.body);
    }
    return response.body;
  }

  private cookieHeader(): string {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  private storeCookies(headers: Headers): void {
    for (const cookie of headers.getSetCookie()) {
      const [pair = '', ...attributes] = cookie.split('; ');
      const separator = pair.indexOf('=');
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      const isExpired = attributes.some((attribute) =>
        attribute.startsWith('Expires=Thu, 01 Jan 1970'),
      );
      if (value === '' || isExpired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }
}

export function toForm(file: Buffer, fields: Record<string, string> = {}, name = 'slika.jpg') {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  form.set('file', new Blob([new Uint8Array(file)], { type: 'image/jpeg' }), name);
  return form;
}
