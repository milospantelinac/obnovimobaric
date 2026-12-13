import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { z } from 'zod';
import { type Form, useForm } from '~/composables/useForm';
import { ApiError } from '~/services/http';
import { accessibilityProblems } from './support/accessibility';

interface Values {
  consent: boolean;
  email: string;
  quantity: number | null;
}

const schema = z.object({
  email: z.email('Unesite ispravnu adresu.'),
  quantity: z.number('Upišite broj.').positive('Količina mora biti veća od nule.'),
  consent: z.literal(true, 'Potrebna je Vaša saglasnost.'),
});

function show(
  submit: (values: Values) => Promise<void> = async () => {},
  rules: () => Promise<typeof schema> = async () => schema,
) {
  let form!: Form<Values>;
  const sent = vi.fn();
  const wrapper = mount(
    defineComponent({
      setup() {
        form = useForm<Values>({
          initial: () => ({ consent: false, email: '', quantity: null }),
          schema: rules,
          submit,
        });
        return { form, sent };
      },
      // In the page the consent comes last, although it is the first of the values.
      template: `<main><h1>Obrazac</h1><UiForm :form="form" @sent="sent">
        <UiInput v-model="form.values.email" name="email" label="E-pošta" type="email" hint="Nije javna." />
        <UiQuantity v-model="form.values.quantity" name="quantity" label="Koliko?" />
        <UiCheckbox v-model="form.values.consent" name="consent" label="Saglasan sam" />
        <UiButton type="submit" :loading="form.isSubmitting.value">Pošalji</UiButton>
      </UiForm></main>`,
    }),
    { attachTo: document.body },
  );
  const send = async (): Promise<void> => {
    await wrapper.get('form').trigger('submit');
    await flushPromises();
  };
  return { wrapper, form, sent, send };
}

const text = (wrapper: VueWrapper, selector: string): string =>
  wrapper.get(selector).text().replace(/\s+/g, ' ');
/** What a screen reader says after the name of a field. */
const description = (wrapper: VueWrapper, name: string): string =>
  (wrapper.get(`[name="${name}"]`).attributes('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent?.replace(/\s+/g, ' ').trim())
    .join(' ');

describe('a form that cannot be sent', () => {
  it('lists what is wrong in the order of the fields, and gets the focus', async () => {
    const { wrapper, send, sent } = show();
    await send();
    const alert = wrapper.get('[role="alert"]');
    expect(alert.findAll('li').map((item) => item.text())).toEqual([
      'E-pošta: Unesite ispravnu adresu.',
      'Koliko? Upišite broj.',
      // The label of a consent is a whole paragraph, so its message stands alone.
      'Potrebna je Vaša saglasnost.',
    ]);
    expect(document.activeElement).toBe(alert.element);
    expect(sent).not.toHaveBeenCalled();

    // The message leads to its field.
    await alert.findAll('a')[0]?.trigger('click');
    expect(document.activeElement).toBe(wrapper.get('[name="email"]').element);
  });

  it('connects every message with its field', async () => {
    const { wrapper, send } = show();
    expect(description(wrapper, 'email')).toBe('Nije javna.');
    await send();
    expect(wrapper.get('[name="email"]').attributes('aria-invalid')).toBe('true');
    expect(description(wrapper, 'email')).toBe('Greška: Unesite ispravnu adresu. Nije javna.');
    expect(await accessibilityProblems(wrapper.element)).toEqual([]);
  });

  it('removes a message as soon as the field changes, while the list stays in its place', async () => {
    const { wrapper, send } = show();
    await send();
    await wrapper.get('[name="email"]').setValue('ana@example.com');
    expect(wrapper.get('[name="email"]').attributes('aria-invalid')).toBeUndefined();
    expect(wrapper.findAll('[role="alert"] li')).toHaveLength(3);
  });

  it('shows what the server refused next to the field, and the rest above the form', async () => {
    const refuse = vi
      .fn<(values: Values) => Promise<void>>()
      .mockRejectedValueOnce(
        new ApiError({
          statusCode: 409,
          code: 'EMAIL_TAKEN',
          message: 'Proverite polja.',
          errors: [{ path: 'email', message: 'Ova adresa već ima nalog.' }],
        }),
      )
      .mockRejectedValueOnce(
        new ApiError({ statusCode: 503, code: 'OFFLINE', message: 'Proverite internet vezu.' }),
      )
      .mockResolvedValueOnce();
    const { wrapper, send, sent } = show(refuse);
    await wrapper.get('[name="email"]').setValue('ana@example.com');
    await wrapper.get('[name="quantity"]').setValue('2,5');
    await wrapper.get('[name="consent"]').setValue(true);

    await send();
    expect(description(wrapper, 'email')).toContain('Ova adresa već ima nalog.');
    await send();
    expect(text(wrapper, '[role="alert"]')).toBe('Proverite internet vezu.');
    await send();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(sent).toHaveBeenCalledOnce();
    expect(refuse).toHaveBeenLastCalledWith({
      email: 'ana@example.com',
      quantity: 2.5,
      consent: true,
    });
  });
});

describe('a form whose rules did not arrive', () => {
  it('leaves the check to the API', async () => {
    const submit = vi.fn(async () => {});
    const { wrapper, send, sent } = show(submit, () =>
      Promise.reject(new TypeError('Importing a module script failed.')),
    );
    await wrapper.get('[name="email"]').setValue('ana@example.com');
    await send();
    expect(submit).toHaveBeenCalledWith({
      email: 'ana@example.com',
      quantity: null,
      consent: false,
    });
    expect(sent).toHaveBeenCalledOnce();
  });
});

describe('a form that is being sent', () => {
  it('cannot be sent twice, and the button keeps the focus', async () => {
    let finish!: () => void;
    const submit = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { wrapper, form } = show(submit);
    Object.assign(form.values, { email: 'ana@example.com', quantity: 1, consent: true });
    const button = wrapper.get('button');
    button.element.focus();

    await button.trigger('submit');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(button.attributes('aria-disabled')).toBe('true');
    expect(button.attributes('disabled')).toBeUndefined();
    await wrapper.get('form').trigger('submit');
    expect(submit).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(button.element);

    finish();
    await flushPromises();
    expect(button.attributes('aria-disabled')).toBeUndefined();
    expect(form.isDirty.value).toBe(false);
  });
});

describe('a quantity', () => {
  it.each([
    ['1.250', 1250],
    ['2,5', 2.5],
    ['1.250,75', 1250.75],
    [' 12 ', 12],
    ['', null],
    ['tri', Number.NaN],
  ])('written as "%s" is %s', async (written, value) => {
    const { wrapper, form } = show();
    await wrapper.get('[name="quantity"]').setValue(written);
    expect(form.values.quantity).toEqual(value);
  });

  it('follows a change from outside, but never rewrites what somebody is typing', async () => {
    const { wrapper, form } = show();
    const input = wrapper.get<HTMLInputElement>('[name="quantity"]');
    form.values.quantity = 1200;
    await flushPromises();
    expect(input.element.value).toBe('1.200');
    await input.setValue('2,50');
    expect(input.element.value).toBe('2,50');
    expect(form.values.quantity).toBe(2.5);
  });
});
