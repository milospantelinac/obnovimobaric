import { createHash } from 'node:crypto';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UiCaptcha from '~/components/ui/UiCaptcha.vue';
import { createHttpClient } from '~/services/http';
import { accessibilityProblems } from './support/accessibility';

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const refused = () =>
  json(403, { statusCode: 403, code: 'CAPTCHA_REQUIRED', message: 'Osvežite stranicu.' });

const challenge = (salt: string, number: number) => ({
  salt,
  challenge: createHash('sha256').update(`${salt}:${number}`).digest('hex'),
  max: 1200,
  signature: 'potpis',
});

const server = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
let captcha: typeof import('~/services/captcha');
beforeEach(async () => {
  server.mockReset();
  vi.stubGlobal('fetch', server);
  vi.resetModules();
  captcha = await import('~/services/captcha');
});

describe('the captcha', () => {
  it('finds the number wherever it is', async () => {
    for (const number of [0, 499, 500, 1200]) {
      expect(await captcha.solveCaptcha(challenge('so', number))).toBe(number);
    }
    await expect(captcha.solveCaptcha({ ...challenge('so', 1), max: 0 })).rejects.toThrow();
  });

  it('is solved once for all touches of a form, and again for the next request', async () => {
    server.mockImplementation(async () => json(200, challenge('so', 7)));
    captcha.prepareCaptcha();
    captcha.prepareCaptcha();
    expect(captcha.captchaState.value).toBe('working');
    expect(await captcha.takeCaptcha()).toBe('so:7:potpis');
    expect(captcha.captchaState.value).toBe('done');
    expect(server).toHaveBeenCalledOnce();

    await captcha.takeCaptcha();
    expect(server).toHaveBeenCalledTimes(2);
  });

  it('is solved again when it has become too old', async () => {
    server.mockImplementation(async () => json(200, challenge('so', 7)));
    captcha.prepareCaptcha();
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 9 * 60_000);
    await captcha.takeCaptcha();
    expect(server).toHaveBeenCalledTimes(2);
  });

  it('starts again after a loss of connection', async () => {
    server.mockImplementation(async () => json(400, {}));
    await expect(captcha.takeCaptcha()).rejects.toThrow();
    expect(captcha.captchaState.value).toBe('failed');
    server.mockImplementation(async () => json(200, challenge('so', 7)));
    await expect(captcha.takeCaptcha()).resolves.toBe('so:7:potpis');
  });
});

describe('a request of a form', () => {
  const headersOf = (call: number) => new Headers(server.mock.calls[call]?.[1].headers);

  it('carries the solution, and other requests do not', async () => {
    server.mockImplementation(async () => json(200, {}));
    const http = createHttpClient({ baseUrl: '', headers: () => ({}), captcha: async () => 'a' });
    await http.form.post('/reports', {});
    await http.post('/visits', {});
    expect(headersOf(0).get('x-captcha')).toBe('a');
    expect(headersOf(1).has('x-captcha')).toBe(false);
  });

  it('is sent once more with a new solution, but not for ever', async () => {
    const solve = vi.fn().mockResolvedValueOnce('a').mockResolvedValue('b');
    const http = createHttpClient({ baseUrl: '', headers: () => ({}), captcha: solve });
    server.mockResolvedValueOnce(refused()).mockResolvedValueOnce(json(200, { id: 1 }));
    await expect(http.form.put('/users/me', {})).resolves.toEqual({ id: 1 });
    expect(headersOf(1).get('x-captcha')).toBe('b');

    server.mockImplementation(async () => refused());
    await expect(http.form.put('/users/me', {})).rejects.toMatchObject({
      code: 'CAPTCHA_REQUIRED',
    });
    expect(server).toHaveBeenCalledTimes(4);
  });
});

describe('on the page', () => {
  it('says what is happening', async () => {
    const wrapper = mount(UiCaptcha, { attachTo: document.body });
    expect(wrapper.text()).toBe('Provera da niste robot obavlja se sama.');
    expect(await accessibilityProblems(wrapper.element)).toEqual([]);
  });

  it('stands in every form that sends something', () => {
    const sources = import.meta.glob<string>('../{components,pages}/**/*.vue', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const forms = Object.entries(sources).filter(([, source]) => source.includes('</UiForm>'));
    expect(forms.length).toBeGreaterThan(20);
    const without = forms.filter(([, source]) => !source.includes('<UiCaptcha />'));
    expect(without.map(([path]) => path)).toEqual([]);
  });
});
