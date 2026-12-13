import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import { accessibilityProblems } from './support/accessibility';

function show({ dirty = false } = {}) {
  const isOpen = ref(false);
  const wrapper = mount(
    defineComponent({
      setup: () => ({ isOpen, dirty }),
      template: `<main><h1>Strana</h1>
        <button type="button" id="opener" @click="isOpen = true">Otvori</button>
        <UiDialog v-model="isOpen" title="Nova ponuda" :dirty="dirty">
          <label>Ime <input name="name" /></label>
        </UiDialog></main>`,
    }),
    { attachTo: document.body },
  );
  const open = async (): Promise<void> => {
    const opener = wrapper.get<HTMLButtonElement>('#opener');
    opener.element.focus();
    await opener.trigger('click');
    await flushPromises();
  };
  return { wrapper, isOpen, open, dialog: wrapper.get<HTMLDialogElement>('dialog') };
}

describe('a window', () => {
  it('has a name, and holds nothing while it is closed', async () => {
    const { wrapper, dialog, open } = show();
    expect(dialog.element.open).toBe(false);
    expect(dialog.text()).toBe('');

    await open();
    expect(dialog.element.open).toBe(true);
    const name = document.getElementById(dialog.attributes('aria-labelledby') ?? '');
    expect(name?.textContent).toBe('Nova ponuda');
    expect(await accessibilityProblems(wrapper.element)).toEqual([]);
  });

  it.each([
    [
      'the button',
      async (dialog: ReturnType<typeof show>['dialog']) => dialog.get('button').trigger('click'),
    ],
    [
      'the Escape key',
      async (dialog: ReturnType<typeof show>['dialog']) => dialog.trigger('keydown.esc'),
    ],
  ])('closes with %s and gives the focus back', async (_name, close) => {
    const { isOpen, dialog, open } = show();
    await open();
    await close(dialog);
    await flushPromises();
    expect(isOpen.value).toBe(false);
    expect(dialog.element.open).toBe(false);
    expect(document.activeElement?.id).toBe('opener');
    expect(document.documentElement.classList.contains('overflow-hidden')).toBe(false);
  });

  it('does not throw away what somebody typed without asking', async () => {
    const { isOpen, dialog, open } = show({ dirty: true });
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirm);
    await open();
    await dialog.get('button').trigger('click');
    expect(isOpen.value).toBe(true);
    await dialog.get('button').trigger('click');
    expect(isOpen.value).toBe(false);
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('works in old browsers too, which do not know this element', async () => {
    const {
      open: isOpenProperty,
      showModal,
      close,
    } = Object.getOwnPropertyDescriptors(HTMLDialogElement.prototype);
    for (const name of ['open', 'showModal', 'close']) {
      Reflect.deleteProperty(HTMLDialogElement.prototype, name);
    }
    try {
      const { dialog, open } = show();
      expect(dialog.element.open).toBeUndefined();
      await open();
      expect(dialog.attributes('open')).toBeDefined();
      expect(document.activeElement?.textContent).toContain('Zatvori');
      await dialog.get('button').trigger('click');
      await flushPromises();
      expect(dialog.attributes('open')).toBeUndefined();
      expect(document.activeElement?.id).toBe('opener');
      expect(document.documentElement.classList.contains('overflow-hidden')).toBe(false);
    } finally {
      Object.defineProperties(HTMLDialogElement.prototype, {
        open: isOpenProperty!,
        showModal: showModal!,
        close: close!,
      });
    }
  });
});
