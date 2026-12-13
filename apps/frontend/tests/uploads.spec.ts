import type { OwnerImage } from '@obnovimo/shared';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { usePhotoUpload } from '~/composables/usePhotoUpload';
import { ApiError } from '~/services/http';
import { photoProblem } from '~/utils/photo';
import { useNuxtApp } from './support/nuxt';

const picture = (name: string): File => new File(['x'], name, { type: 'image/jpeg' });

function start(uploadImage: (project: string, form: FormData) => Promise<OwnerImage>) {
  useNuxtApp().$api = { projects: { uploadImage } };
  const onUploaded = vi.fn();
  return {
    onUploaded,
    ...usePhotoUpload({ projectId: 'p', kind: () => 'BEFORE', onUploaded }),
  };
}

describe('sending photographs', () => {
  it('goes one by one, and a failure does not stop the others', async () => {
    let running = 0;
    const uploadImage = vi.fn(async (_project: string, form: FormData) => {
      running += 1;
      expect(running).toBe(1);
      expect([...form.keys()]).toEqual(['kind', 'file']);
      await Promise.resolve();
      running -= 1;
      if (uploadImage.mock.calls.length === 2) {
        throw new ApiError({ statusCode: 415, code: 'INVALID_IMAGE', message: 'Nije slika.' });
      }
      return { id: 'i' } as OwnerImage;
    });
    const { uploads, add, onUploaded, hasFailed } = start(uploadImage);
    add([picture('1.jpg'), picture('2.jpg'), picture('3.jpg')]);
    await flushPromises();
    expect(onUploaded).toHaveBeenCalledTimes(2);
    expect(hasFailed.value).toBe(true);
    // What failed stays on the screen, with the reason.
    expect(uploads.value.map(({ name, error }) => [name, error])).toEqual([
      ['2.jpg', 'Nije slika.'],
    ]);
  });

  it('can be tried again or given up', async () => {
    const uploadImage = vi
      .fn<() => Promise<OwnerImage>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ id: 'i' } as OwnerImage)
      .mockRejectedValueOnce(new Error('offline'));
    const { uploads, add, retry, remove, onUploaded } = start(uploadImage);
    add([picture('1.jpg')]);
    await flushPromises();
    retry(uploads.value[0]!);
    await flushPromises();
    expect(onUploaded).toHaveBeenCalledOnce();
    expect(uploads.value).toEqual([]);

    add([picture('2.jpg')]);
    await flushPromises();
    remove(uploads.value[0]!.key);
    expect(uploads.value).toEqual([]);
  });

  it('does not start with a file that the server would refuse', async () => {
    const uploadImage = vi.fn();
    const { uploads, add } = start(uploadImage);
    add([new File(['MZ'], 'program.exe', { type: 'application/x-msdownload' })]);
    await flushPromises();
    expect(uploadImage).not.toHaveBeenCalled();
    expect(uploads.value[0]).toMatchObject({ state: 'failed' });
    expect(uploads.value[0]?.error).toContain('JPG, PNG ili WebP');
    const huge = { type: 'image/jpeg', size: 13 * 1024 * 1024 } as Blob;
    expect(photoProblem(huge)).toContain('12 MB');
  });
});
