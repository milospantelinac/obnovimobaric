import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SiteCookieNotice from '~/components/site/SiteCookieNotice.vue';
import { accessibilityProblems } from './support/accessibility';

const show = async () => {
  const wrapper = mount(SiteCookieNotice, { attachTo: document.body });
  await flushPromises();
  return wrapper;
};
beforeEach(() => localStorage.clear());

describe('the notice about cookies', () => {
  it('leads to the details and does not come back after it was closed', async () => {
    const wrapper = await show();
    expect(wrapper.text()).toContain('samo neophodne kolačiće');
    expect(wrapper.get('a').attributes('href')).toBe('/politika-privatnosti#kolacici');
    expect(await accessibilityProblems(wrapper.element)).toEqual([]);

    await wrapper.get('button').trigger('click');
    expect(wrapper.find('section').exists()).toBe(false);
    expect((await show()).find('section').exists()).toBe(false);
  });

  it('can be closed also where the browser stores nothing', async () => {
    const refuse = () => {
      throw new Error('SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
    const wrapper = await show();
    await wrapper.get('button').trigger('click');
    expect(wrapper.find('section').exists()).toBe(false);
  });
});
