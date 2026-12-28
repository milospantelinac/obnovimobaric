import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import {
  IMAGE_VARIANTS,
  type OwnerImage,
  type OwnerProject,
  type Paginated,
  type ProjectCard,
  type ProjectDetail,
} from '@obnovimo/shared';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app.js';
import { type Client, toForm } from '../support/client.js';
import { CONTACT, photograph, Scenario } from '../support/scenario.js';

let app: TestApp;
let scenario: Scenario;
let admin: Client;

beforeAll(async () => {
  app = await startApp();
  scenario = new Scenario(app);
  admin = (await scenario.admin()).client;
});
afterAll(() => app.close());

const newDraft = async () => {
  const { client: owner } = await scenario.signUp();
  const project = await owner.post<OwnerProject>('/projects', { contact: CONTACT });
  return { owner, id: project.id };
};

const download = async (client: Client, path: string) => {
  const response = await client.request<Buffer>('GET', path);
  expect(response.status).toBe(200);
  return response;
};

/** A valid PNG header that promises far more pixels than the file contains. */
function pixelBomb(side: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const content = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4);
    checksum.writeUInt32BE(crc32(content));
    return Buffer.concat([length, content, checksum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(side, 0);
  header.writeUInt32BE(side, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.alloc(1000))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

describe('uploading a photograph', () => {
  it.each(['jpeg', 'png', 'webp'] as const)('accepts %s and makes all sizes', async (format) => {
    const { owner, id } = await newDraft();
    const file = await sharp(await photograph(2000, 1500))
      .toFormat(format)
      .toBuffer();
    const image = await owner.upload<OwnerImage>(`/projects/${id}/images`, file, {
      kind: 'BEFORE',
      alt: 'Krov posle oštećenja',
    });
    expect(image).toMatchObject({
      width: 1600,
      height: 1200,
      isCover: true,
      kind: 'BEFORE',
      alt: 'Krov posle oštećenja',
    });
    const widths = { small: 480, medium: 960, large: 1600, fallback: 960, share: 1200 };
    for (const variant of IMAGE_VARIANTS) {
      const { body, headers } = await download(owner, `/media/${image.id}/${variant}`);
      const metadata = await sharp(body).metadata();
      expect(metadata.width).toBe(widths[variant]);
      expect(headers.get('content-type')).toBe(`image/${metadata.format}`);
      expect(headers.get('x-content-type-options')).toBe('nosniff');
      expect(headers.get('cache-control')).toBe('private, max-age=86400');
    }
  });

  it('removes the GPS position and everything else about the phone', async () => {
    const { owner, id } = await newDraft();
    const file = await sharp(await photograph())
      .withExif({
        IFD0: { Make: 'TelefonTest', Copyright: 'Petar Petrović' },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '44/1 38/1 1234/100',
          GPSLongitudeRef: 'E',
          GPSLongitude: '20/1 15/1 4321/100',
        },
      })
      .jpeg()
      .toBuffer();
    expect((await sharp(file).metadata()).exif?.includes('TelefonTest')).toBe(true);

    const image = await owner.upload<OwnerImage>(`/projects/${id}/images`, file);
    for (const variant of IMAGE_VARIANTS) {
      const { body } = await download(owner, `/media/${image.id}/${variant}`);
      const { exif, xmp, iptc, comments } = await sharp(body).metadata();
      expect([exif, xmp, iptc, comments]).toEqual([undefined, undefined, undefined, undefined]);
      expect(body.includes('TelefonTest')).toBe(false);
    }
  });

  it('turns pictures the right way up', async () => {
    const { owner, id } = await newDraft();
    const sideways = await sharp(await photograph(900, 700))
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const image = await owner.upload<OwnerImage>(`/projects/${id}/images`, sideways);
    expect(image).toMatchObject({ width: 700, height: 900 });
  });

  it('stores files under random names, whatever the browser calls them', async () => {
    const { owner, id } = await newDraft();
    const { status } = await owner.request('POST', `/projects/${id}/images`, {
      form: toForm(await photograph(), {}, '../../../../etc/krov.php'),
    });
    expect(status).toBe(201);
    const row = await app.prisma.projectImage.findFirstOrThrow({ where: { projectId: id } });
    const files = await readdir(join(app.uploadDir, row.storageKey.slice(0, 2), row.storageKey));
    expect(files.sort()).toEqual([
      'fallback.jpg',
      'large.webp',
      'medium.webp',
      'share.jpg',
      'small.webp',
    ]);
  });
});

describe('a dangerous or broken file', () => {
  const SCRIPT = '<script>alert(1)</script>';
  let valid: Buffer;

  beforeAll(async () => {
    valid = await photograph();
  });

  it.each<[string, () => Buffer | Promise<Buffer>]>([
    ['SVG', () => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg">${SCRIPT}</svg>`)],
    ['HTML with the name of a picture', () => Buffer.from(`<!doctype html>${SCRIPT}`)],
    ['a Windows program', () => Buffer.concat([Buffer.from('MZ'), Buffer.alloc(5000)])],
    ['a shell script', () => Buffer.from('#!/bin/sh\nrm -rf /\n')],
    [
      'a script behind a JPEG signature',
      () =>
        Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from('<?php system($_GET[0]); ?>')]),
    ],
    ['half a photograph', () => valid.subarray(0, Math.floor(valid.length / 2))],
    ['an empty file', () => Buffer.alloc(0)],
    ['a GIF', async () => sharp(valid).gif().toBuffer()],
    ['a picture that would unpack to gigabytes', () => pixelBomb(30_000)],
    ['a picture that is too small to show anything', async () => photograph(200, 200)],
  ])('is refused: %s', async (_name, makeFile) => {
    const { owner, id } = await newDraft();
    const response = await owner.request('POST', `/projects/${id}/images`, {
      form: toForm(await makeFile()),
    });
    expect(response.status).toBe(415);
    expect(response.body).toMatchObject({ code: 'INVALID_IMAGE', errors: [{ path: 'file' }] });
    expect(await app.prisma.projectImage.count({ where: { projectId: id } })).toBe(0);
  });

  it('is refused when it is larger than 12 MB', async () => {
    const { owner, id } = await newDraft();
    const response = await owner.request('POST', `/projects/${id}/images`, {
      form: toForm(Buffer.concat([valid, Buffer.alloc(12 * 1024 * 1024)])),
    });
    expect(response.status).toBe(413);
  });

  it('loses a payload hidden behind a real photograph', async () => {
    const { owner, id } = await newDraft();
    const polyglot = Buffer.concat([valid, Buffer.from(`${SCRIPT}<?php phpinfo(); ?>`)]);
    const image = await owner.upload<OwnerImage>(`/projects/${id}/images`, polyglot);
    for (const variant of IMAGE_VARIANTS) {
      const { body } = await download(owner, `/media/${image.id}/${variant}`);
      expect(body.includes('<script>')).toBe(false);
      expect(body.includes('<?php')).toBe(false);
    }
  });

  it('leaves nothing behind on the disk', async () => {
    const entries = await readdir(app.uploadDir);
    expect(entries.filter((name) => name.startsWith('.incoming-'))).toEqual([]);
  });

  it('cannot be smuggled in with a second file or without one', async () => {
    const { owner, id } = await newDraft();
    const two = toForm(valid);
    two.append('file', new Blob([new Uint8Array(valid)]), 'druga.jpg');
    expect((await owner.request('POST', `/projects/${id}/images`, { form: two })).status).toBe(400);
    const none = new FormData();
    none.set('alt', 'bez slike');
    expect((await owner.request('POST', `/projects/${id}/images`, { form: none })).status).toBe(
      400,
    );
  });
});

describe('arranging photographs', () => {
  it('keeps exactly one cover', async () => {
    const { owner, id } = await newDraft();
    const path = `/projects/${id}/images`;
    const first = await owner.upload<OwnerImage>(path, await photograph());
    const second = await owner.upload<OwnerImage>(path, await photograph());
    const third = await owner.upload<OwnerImage>(path, await photograph());
    expect([first, second, third].map(({ isCover }) => isCover)).toEqual([true, false, false]);

    const ordered = await owner.put<OwnerImage[]>(`${path}/order`, {
      imageIds: [third.id, first.id, second.id],
      coverImageId: second.id,
    });
    expect(ordered.map(({ id: imageId }) => imageId)).toEqual([third.id, first.id, second.id]);
    expect(ordered.filter(({ isCover }) => isCover).map(({ id: imageId }) => imageId)).toEqual([
      second.id,
    ]);

    await owner.delete(`${path}/${second.id}`);
    const { images } = await owner.get<OwnerProject>(`/projects/${id}/manage`);
    expect(images.map(({ id: imageId, isCover }) => [imageId, isCover])).toEqual([
      [third.id, true],
      [first.id, false],
    ]);
  });

  it('refuses an order that does not match, for example from an old tab', async () => {
    const { owner, id } = await newDraft();
    const image = await owner.upload<OwnerImage>(`/projects/${id}/images`, await photograph());
    await owner.upload<OwnerImage>(`/projects/${id}/images`, await photograph());
    const error = await owner.failing('PUT', `/projects/${id}/images/order`, {
      imageIds: [image.id],
    });
    expect(error.code).toBe('IMAGES_CHANGED');
  });

  it('pairs a photograph with the one taken before', async () => {
    const { owner, project } = await scenario.published(admin);
    const before = project.images[0]!;
    const after = await owner.upload<OwnerImage>(
      `/projects/${project.id}/images`,
      await photograph(),
      {
        kind: 'AFTER',
      },
    );
    await owner.patch(`/projects/${project.id}/images/${after.id}`, {
      kind: 'AFTER',
      alt: 'Novi krov',
      caption: 'Posle mesec dana',
      beforeImageId: before.id,
    });
    const page = await app.client().get<ProjectDetail>(`/projects/${project.slug}`);
    expect(page.images.find(({ id }) => id === after.id)).toMatchObject({
      kind: 'AFTER',
      caption: 'Posle mesec dana',
      beforeImageId: before.id,
    });
    expect(page.updates[0]).toMatchObject({ type: 'PHOTOS_ADDED' });
  });

  it('are counted on the card of the project, without those that visitors can not see', async () => {
    const { owner, project } = await scenario.published(admin);
    const extra = await owner.upload<OwnerImage>(
      `/projects/${project.id}/images`,
      await photograph(),
    );
    const card = async () => {
      const { items } = await app
        .client()
        .get<Paginated<ProjectCard>>('/projects?sort=newest&pageSize=50');
      return items.find(({ id }) => id === project.id);
    };
    const count = project.images.length + 1;
    expect(await card()).toMatchObject({
      photoCount: count,
      outstandingCategories: [
        ...new Set(project.requirements.map(({ category }) => category.slug)),
      ],
    });
    await admin.post(`/admin/images/${extra.id}/visibility`, {
      hidden: true,
      reason: 'Na fotografiji se vidi registarska tablica.',
    });
    expect((await card())?.photoCount).toBe(count - 1);
  });

  it('is limited to thirty', async () => {
    const { owner, id } = await newDraft();
    await app.prisma.projectImage.createMany({
      data: Array.from({ length: 30 }, (_, sortOrder) => ({
        projectId: id,
        storageKey: crypto.randomUUID(),
        width: 900,
        height: 700,
        sortOrder,
      })),
    });
    const response = await owner.request('POST', `/projects/${id}/images`, {
      form: toForm(await photograph()),
    });
    expect(response.body).toMatchObject({ statusCode: 409, code: 'TOO_MANY_IMAGES' });
  });

  it('deletes the files together with the photograph', async () => {
    const { owner, id } = await newDraft();
    const image = await owner.upload<OwnerImage>(`/projects/${id}/images`, await photograph());
    const { storageKey } = await app.prisma.projectImage.findUniqueOrThrow({
      where: { id: image.id },
    });
    await owner.delete(`/projects/${id}/images/${image.id}`);
    expect(await readdir(join(app.uploadDir, storageKey.slice(0, 2)))).not.toContain(storageKey);
    expect((await owner.request('GET', `/media/${image.id}/small`)).status).toBe(404);
  });
});

describe('who can open a photograph', () => {
  it('is only the owner and administrators until the project is public', async () => {
    const { client: owner } = await scenario.signUp();
    const { id, images } = await scenario.draft(owner);
    const path = `/media/${images[0]?.id}/small`;
    const { client: stranger } = await scenario.signUp();
    const status = async (client: Client) => (await client.request('GET', path)).status;

    expect(await status(owner)).toBe(200);
    expect(await status(admin)).toBe(200);
    expect(await status(stranger)).toBe(404);
    expect(await status(app.client())).toBe(404);

    await scenario.submit(owner, id);
    await scenario.approve(admin, id);
    expect(await status(app.client())).toBe(200);
  });

  it('refuses sizes and addresses that do not exist', async () => {
    const { project } = await scenario.published(admin);
    const id = project.images[0]?.id;
    for (const path of [`/media/${id}/original`, '/media/..%2f..%2fetc/small', '/media/1/small']) {
      expect([400, 404]).toContain((await app.client().request('GET', path)).status);
    }
  });
});
