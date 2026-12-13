import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, compactQuery, createHttpClient, toApiError } from '~/services/http';
import { csrfToken, renewSession } from '~/services/session';

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
const expired = () =>
  json(401, { statusCode: 401, code: 'UNAUTHENTICATED', message: 'Prijavite se ponovo.' });

const server = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
beforeEach(() => {
  server.mockReset();
  vi.stubGlobal('fetch', server);
});

const client = (renew?: () => Promise<boolean>) =>
  createHttpClient({
    baseUrl: '/api/v1',
    headers: (method): Record<string, string> => (method === 'GET' ? {} : { 'X-CSRF-Token': 't' }),
    ...(renew && { renewSession: renew }),
  });

describe('a request', () => {
  it('leaves out empty filters and writes lists the way shared links do', async () => {
    server.mockResolvedValue(json(200, { items: [] }));
    await client().get('/projects', { type: ['material', 'service'], q: '', page: undefined });
    expect(server.mock.calls[0]?.[0]).toBe('/api/v1/projects?type=material,service');
    expect(compactQuery({ a: null, b: false, c: 0, d: [] })).toEqual({ b: 'false', c: '0' });
  });

  it('is repeated once after a new access token', async () => {
    server.mockResolvedValueOnce(expired()).mockResolvedValueOnce(json(200, { id: 'x' }));
    const renew = vi.fn().mockResolvedValue(true);
    await expect(client(renew).post('/projects', {})).resolves.toEqual({ id: 'x' });
    expect(renew).toHaveBeenCalledOnce();
  });

  it('ends when the session is really over, instead of asking for ever', async () => {
    server.mockImplementation(async () => expired());
    const renew = vi.fn().mockResolvedValue(true);
    await expect(client(renew).post('/projects', {})).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    });
    expect(server).toHaveBeenCalledTimes(2);

    await expect(client(async () => false).get('/users/me')).rejects.toBeInstanceOf(ApiError);
    expect(server).toHaveBeenCalledTimes(3);
  });

  it('that changes something is never repeated by itself', async () => {
    server.mockImplementation(async () => json(503, {}));
    await expect(client().post('/requirements/1/contributions', {})).rejects.toThrow();
    expect(server).toHaveBeenCalledOnce();
  });

  it('is repeated when it only reads and the server is restarting', async () => {
    server.mockResolvedValueOnce(json(503, {})).mockResolvedValueOnce(json(200, []));
    await expect(client().get('/categories')).resolves.toEqual([]);
  });
});

describe('an error', () => {
  it('always has a message that people understand', async () => {
    server.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(client().post('/offers', {})).rejects.toMatchObject({
      code: 'OFFLINE',
      message: expect.stringContaining('Proverite internet vezu'),
    });

    server.mockResolvedValue(new Response('<html>413</html>', { status: 413 }));
    await expect(client().post('/offers', {})).rejects.toThrow('Fajl je prevelik.');

    const trace = vi.spyOn(console, 'error').mockImplementation(() => {});
    const mistake = new TypeError('x is undefined');
    expect(toApiError(mistake).message).not.toContain('undefined');
    expect(trace).toHaveBeenCalledWith(mistake);
    trace.mockRestore();
  });

  it('can be handed over as the kind of error that the server needs', async () => {
    server.mockImplementation(async () =>
      json(410, { statusCode: 410, code: 'GONE', message: 'x' }),
    );
    const onServer = createHttpClient({
      baseUrl: 'http://backend:4000/api/v1',
      headers: () => ({}),
      asThrown: ({ statusCode, data }) => Object.assign(new Error('other'), { statusCode, data }),
    });
    const error = await onServer.get('/projects/hidden').catch((cause: unknown) => cause);
    expect(error).not.toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ statusCode: 410, data: { code: 'GONE' } });
  });
});

describe('renewing a session', () => {
  it('happens once for all requests that are waiting for it', async () => {
    document.cookie = 'ob_csrf=tajna%2B1';
    expect(csrfToken()).toBe('tajna+1');
    server.mockImplementation(async () => new Response(null, { status: 204 }));
    const results = await Promise.all([renewSession('/api/v1'), renewSession('/api/v1')]);
    expect(results).toEqual([true, true]);
    expect(server).toHaveBeenCalledOnce();
    expect(new Headers(server.mock.calls[0]?.[1].headers).get('X-CSRF-Token')).toBe('tajna+1');
  });

  it('is not even tried by somebody who never signed in', async () => {
    document.cookie = 'ob_csrf=; max-age=0';
    expect(await renewSession('/api/v1')).toBe(false);
    expect(server).not.toHaveBeenCalled();
  });
});
