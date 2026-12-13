import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { EARLY_SCRIPT } from '~/build/early-script.mjs';
import { keepEarlyInput } from '~/utils/early-input';
import { useNuxtApp } from './support/nuxt';

/** Exactly as in the page: an inline script in the head. */
const runEarlyScript = (): void => {
  new Function(EARLY_SCRIPT)();
};

/** A page that has arrived from the server, while the application is still being downloaded. */
const show = (html: string): void => {
  document.body.innerHTML = html;
};
const find = (name: string) => document.querySelector(`[name="${name}"], fieldset#${name}`);

describe('what people type before the scripts arrive', () => {
  beforeEach(() => {
    useNuxtApp().isHydrating = true;
  });

  it('stays, and keeps the type that the form works with', () => {
    show(`
      <input name="email" value="" />
      <textarea name="message"></textarea>
      <input type="checkbox" name="consent" />
      <input type="checkbox" name="publish" checked />
      <fieldset id="methods">
        <input type="checkbox" value="SMS" checked /><input type="checkbox" value="VIBER" checked />
      </fieldset>
      <fieldset id="reason">
        <input type="radio" value="SPAM" /><input type="radio" value="OTHER" checked />
      </fieldset>
      <input name="quantity" value="12" />`);
    (find('email') as HTMLInputElement).value = 'ana@example.com';
    (find('message') as HTMLTextAreaElement).value = 'Dobar dan';

    const values = {
      email: '',
      message: '',
      consent: false,
      publish: false,
      methods: [] as string[],
      reason: null as string | null,
      quantity: null as number | null,
      missing: 'x',
    };
    keepEarlyInput(values, find);
    expect(values).toEqual({
      email: 'ana@example.com',
      message: 'Dobar dan',
      consent: false,
      publish: true,
      methods: ['SMS', 'VIBER'],
      reason: 'OTHER',
      // A number has its own component, which knows how people write numbers.
      quantity: null,
      missing: 'x',
    });
  });

  it('is written as "a,b" among the filters', () => {
    show(`<fieldset>
      <input type="checkbox" name="type" value="material" checked />
      <input type="checkbox" name="type" value="service" checked />
    </fieldset>`);
    const draft = { type: '' };
    keepEarlyInput(draft, find);
    expect(draft.type).toBe('material,service');
  });

  it('leaves a list without any choice as a list', () => {
    show('<fieldset id="methods"><input type="checkbox" value="SMS" /></fieldset>');
    const values = { methods: ['SMS'] };
    keepEarlyInput(values, find);
    expect(values.methods).toEqual([]);
  });

  it('is not read again later, when the form already has its own values', () => {
    useNuxtApp().isHydrating = false;
    show('<input name="email" value="stara@example.com" />');
    const values = { email: 'nova@example.com' };
    keepEarlyInput(values, find);
    expect(values.email).toBe('nova@example.com');
  });
});

describe('a button pressed before the scripts arrive', () => {
  const press = (selector: string): boolean => {
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.querySelector(selector)?.dispatchEvent(click);
    return click.defaultPrevented;
  };
  const waiting = () => [...document.querySelectorAll('[data-waiting]')].map(({ id }) => id);
  const alert = vi.fn();

  beforeAll(runEarlyScript);
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('alert', alert.mockReset());
    document.documentElement.removeAttribute('data-ready');
    show(`<button type="button" id="offer"><span id="text">Mogu da pomognem</span></button>
      <button type="button" id="call">Pozovi</button><a id="link" href="#x">Projekti</a>`);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is remembered, but only the last one', () => {
    expect(press('#text')).toBe(true);
    expect(waiting()).toEqual(['offer']);
    expect(press('#call')).toBe(true);
    expect(waiting()).toEqual(['call']);
    expect(press('#link')).toBe(false);

    document.documentElement.setAttribute('data-ready', '');
    expect(press('#offer')).toBe(false);
  });

  it('is explained once if the scripts never arrive', () => {
    press('#offer');
    vi.advanceTimersByTime(19_000);
    press('#call');
    vi.advanceTimersByTime(19_000);
    expect(alert).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(alert).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('sačekajte još malo'));
  });

  it('needs no explanation if they arrive late', () => {
    press('#offer');
    vi.advanceTimersByTime(15_000);
    document.documentElement.setAttribute('data-ready', '');
    vi.advanceTimersByTime(60_000);
    expect(alert).not.toHaveBeenCalled();
  });
});

describe('functions that browsers from 2021 lack', () => {
  const { hasOwn } = Object;
  const { at } = Array.prototype;

  afterEach(() => {
    Object.defineProperty(Object, 'hasOwn', { configurable: true, writable: true, value: hasOwn });
    Object.defineProperty(Array.prototype, 'at', { configurable: true, writable: true, value: at });
  });

  it('are added before the libraries need them', () => {
    Reflect.deleteProperty(Object, 'hasOwn');
    Reflect.deleteProperty(Array.prototype, 'at');
    runEarlyScript();

    const { hasOwn: addedHasOwn } = Object;
    const { at: addedAt } = Array.prototype;
    expect(addedHasOwn).not.toBe(hasOwn);
    expect(addedHasOwn({ name: 'Crep' }, 'name')).toBe(true);
    expect(addedHasOwn({ name: 'Crep' }, 'toString')).toBe(false);
    expect(addedAt).not.toBe(at);
    expect(['a', 'b', 'c'].at(-1)).toBe('c');
    expect(['a', 'b', 'c'].at(0)).toBe('a');
    expect(['a'].at(-2)).toBeUndefined();
    // Older code walks through lists with for…in and must not meet a new name there.
    const names: string[] = [];
    for (const name in ['a']) names.push(name);
    expect(names).toEqual(['0']);
  });
});
