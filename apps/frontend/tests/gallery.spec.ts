import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ProjectGallery from '~/components/project/ProjectGallery.vue';
import { illustrationUrl, imageSrcset } from '~/utils/media';
import { accessibilityProblems } from './support/accessibility';
import { image } from './support/fixtures';

const show = (images = [image(1), image(2, { isCover: true }), image(3)]) =>
  mount(ProjectGallery, { props: { images }, attachTo: document.body });

describe('photographs of a project', () => {
  it('start with the cover, and every one has a description', () => {
    const wrapper = show();
    expect(wrapper.findAll('img').map((img) => img.attributes('alt'))).toEqual([
      'Opis fotografije 2',
      'Opis fotografije 1',
      'Opis fotografije 3',
    ]);
    // Space is reserved, so the page doesn't jump while they are loading.
    expect(wrapper.get('img').attributes()).toMatchObject({ width: '1600', height: '1200' });
  });

  it('can be looked at with the keyboard alone', async () => {
    const wrapper = show();
    const opener = wrapper.get<HTMLButtonElement>('button');
    opener.element.focus();
    await opener.trigger('click');
    await flushPromises();
    const dialog = wrapper.get<HTMLDialogElement>('dialog');
    const position = () => dialog.get('[role="status"]').text();
    expect(dialog.element.open).toBe(true);
    expect(position()).toBe('Fotografija 1 od 3');
    expect(await accessibilityProblems(dialog.element)).toEqual([]);

    await dialog.trigger('keydown.right');
    expect(position()).toBe('Fotografija 2 od 3');
    await dialog.trigger('keydown.left');
    await dialog.trigger('keydown.left');
    expect(position()).toBe('Fotografija 3 od 3');
    await dialog.trigger('keydown.esc');
    await flushPromises();
    expect(dialog.element.open).toBe(false);
    expect(document.activeElement).toBe(opener.element);
  });

  it('put "before" and "after" of the same place next to each other', () => {
    const wrapper = show([
      image(1),
      image(2, { kind: 'AFTER', beforeImageId: image(1).id, caption: 'Novi prozori' }),
    ]);
    expect(wrapper.findAll('figcaption').map((caption) => caption.text())).toEqual([
      'Pre',
      'Posle: Novi prozori',
    ]);
  });

  it('take no space when there are none', () => {
    expect(show([]).find('section').exists()).toBe(false);
  });

  it('are replaced by a drawing that exists, always the same one for a project', () => {
    const files = Object.keys(import.meta.glob('../public/illustrations/*.svg'));
    const slugs = Array.from({ length: 60 }, (_, index) => `obnova-krova-${index}`);
    const used = new Set(slugs.map((slug) => illustrationUrl(slug)));
    used.add(illustrationUrl('obnova-krova', true));
    expect([...used].map((url) => `../public${url}`).sort()).toEqual(files.sort());
    expect(illustrationUrl('obnova-krova')).toBe(illustrationUrl('obnova-krova'));
  });

  it('offer only sizes that exist', () => {
    const path = `/api/v1/media/${image(1).id}`;
    expect(imageSrcset(image(1))).toBe(
      `${path}/small 480w, ${path}/medium 960w, ${path}/large 1600w`,
    );
    // A portrait is limited by its height.
    expect(imageSrcset(image(1, { width: 1200, height: 1600 }))).toContain(`${path}/small 360w`);
    // A small photograph is never enlarged, so there is only one size.
    expect(imageSrcset(image(1, { width: 400, height: 300 }))).toBe(`${path}/small 400w`);
  });
});
