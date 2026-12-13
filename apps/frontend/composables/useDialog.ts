import type { Ref } from 'vue';

/**
 * Opens and closes a native <dialog>. Safari before 15.4 doesn't know this element: there is no
 * element.open and no showModal(), only the attribute. The window is still usable there, only less
 * isolated from the rest of the page.
 */
export function useDialog(dialog: Readonly<Ref<HTMLDialogElement | null>>, isOpen: Ref<boolean>) {
  let opener: HTMLElement | null = null;

  function show(): void {
    const element = dialog.value;
    if (!element || element.hasAttribute('open')) return;
    if (typeof element.showModal === 'function') {
      element.showModal();
    } else {
      element.setAttribute('open', '');
      element.querySelector('button')?.focus();
    }
    document.documentElement.classList.add('overflow-hidden');
  }

  function hide(): void {
    const element = dialog.value;
    if (!element?.hasAttribute('open')) return;
    document.documentElement.classList.remove('overflow-hidden');
    if (typeof element.close === 'function') element.close();
    else element.removeAttribute('open');
    opener?.focus();
    opener = null;
  }

  function open(): void {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    show();
  }

  // A dialog that is downloaded on demand is created already open. Its element exists only once it is
  // mounted, and waiting for nextTick() instead would be too early.
  onMounted(() => {
    if (isOpen.value) open();
  });
  watch(isOpen, (next) => (next ? open() : hide()), { flush: 'post' });
  onBeforeUnmount(hide);
}
