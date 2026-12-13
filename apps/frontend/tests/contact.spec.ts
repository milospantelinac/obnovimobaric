import type { RevealedContact } from '@obnovimo/shared';
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ContactReveal from '~/components/project/ContactReveal.vue';
import { ApiError } from '~/services/http';
import { project } from './support/fixtures';
import { useNuxtApp } from './support/nuxt';

const CONTACT: RevealedContact = {
  displayName: 'Porodica Primer',
  phone: '+381600000001',
  phoneDisplay: '060 000 0001',
  preferredHours: null,
  preferredMethods: ['PHONE_CALL', 'VIBER'],
};

function show(revealContact: () => Promise<RevealedContact>) {
  useNuxtApp().$api = { projects: { revealContact } };
  return mount(ContactReveal, { props: { project: project() }, attachTo: document.body });
}

describe('the phone number of a family', () => {
  it('is not on the page until somebody asks for it', async () => {
    const reveal = vi.fn().mockResolvedValue(CONTACT);
    const wrapper = show(reveal);
    expect(wrapper.html()).not.toMatch(/tel:|\+?381|060/);
    expect(reveal).not.toHaveBeenCalled();

    await wrapper.get('button').trigger('click');
    await wrapper.find('button').trigger('click');
    await flushPromises();
    expect(reveal).toHaveBeenCalledOnce();
    expect(reveal).toHaveBeenCalledWith(project().id);
    const call = wrapper.get('a');
    expect(call.attributes('href')).toBe('tel:+381600000001');
    expect(call.text()).toContain('060 000 0001');
    expect(document.activeElement).toBe(call.element);
  });

  it('is offered only in the ways that the family chose', async () => {
    const wrapper = show(async () => CONTACT);
    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('li a').map((link) => [link.text(), link.attributes('href')])).toEqual([
      ['Viber', 'viber://chat?number=%2B381600000001'],
    ]);
  });

  it('says why it cannot be shown, and lets people try again', async () => {
    const reveal = vi
      .fn<() => Promise<RevealedContact>>()
      .mockRejectedValueOnce(
        new ApiError({ statusCode: 429, code: 'TOO_MANY_REQUESTS', message: 'Sačekajte malo.' }),
      )
      .mockResolvedValueOnce(CONTACT);
    const wrapper = show(reveal);
    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe('Sačekajte malo.');

    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('060 000 0001');
  });
});
