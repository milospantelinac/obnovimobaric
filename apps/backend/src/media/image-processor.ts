import { availableParallelism } from 'node:os';
import { Injectable } from '@nestjs/common';
import { type ImageVariant, LIMITS } from '@obnovimo/shared';
import sharp, { type Sharp } from 'sharp';
import { AppError } from '../common/errors/app-error.js';

export interface ProcessedImage {
  width: number;
  height: number;
  files: { variant: ImageVariant; data: Buffer }[];
}

interface VariantSpec {
  extension: 'webp' | 'jpg';
  contentType: string;
  render: (image: Sharp) => Sharp;
}

const fit = (width: number) => (image: Sharp) =>
  image.resize({ width, height: width * 2, fit: 'inside', withoutEnlargement: true });

/**
 * WebP for browsers, one JPEG for very old phones, and one JPEG in the format that social networks
 * expect for link previews.
 */
export const VARIANTS: Record<ImageVariant, VariantSpec> = {
  small: {
    extension: 'webp',
    contentType: 'image/webp',
    render: (image) => fit(480)(image).webp({ quality: 72 }),
  },
  medium: {
    extension: 'webp',
    contentType: 'image/webp',
    render: (image) => fit(960)(image).webp({ quality: 74 }),
  },
  large: {
    extension: 'webp',
    contentType: 'image/webp',
    render: (image) => fit(1600)(image).webp({ quality: 76 }),
  },
  fallback: {
    extension: 'jpg',
    contentType: 'image/jpeg',
    render: (image) => fit(960)(image).jpeg({ quality: 74, mozjpeg: true }),
  },
  share: {
    extension: 'jpg',
    contentType: 'image/jpeg',
    render: (image) =>
      image
        .resize({ width: 1200, height: 630, fit: 'cover', position: 'attention' })
        .jpeg({ quality: 78, mozjpeg: true }),
  },
};

const MAX_PIXELS = 80_000_000;

const NOT_AN_IMAGE =
  'Ovaj fajl nije ispravna fotografija. Pošaljite sliku u formatu JPG, PNG ili WebP.';

/** Photographs are decoded a few at a time, so that a burst of uploads can't exhaust the memory. */
const MAX_CONCURRENT = Math.max(1, Math.min(3, availableParallelism() - 1));

@Injectable()
export class ImageProcessor {
  private active = 0;
  private readonly waiting: (() => void)[] = [];

  /**
   * Nothing from the original file survives except the pixels. Decoding proves that the content is an
   * image, and encoding again drops EXIF, GPS position and anything hidden behind the picture.
   */
  async process(input: Buffer, minSide: number = LIMITS.imageMinSide): Promise<ProcessedImage> {
    // Checked before sharp sees the data: the library could also open SVG and other formats that
    // have a much larger attack surface.
    if (!hasAllowedSignature(input)) throw invalidImage(NOT_AN_IMAGE);

    return this.limited(async () => {
      try {
        const source = sharp(input, {
          failOn: 'error',
          limitInputPixels: MAX_PIXELS,
          pages: 1,
        });
        const metadata = await source.metadata();
        if (!metadata.width || !metadata.height) throw invalidImage(NOT_AN_IMAGE);
        if (Math.min(metadata.width, metadata.height) < minSide) {
          throw invalidImage(
            `Slika je premala. Kraća strana mora imati najmanje ${minSide} piksela.`,
          );
        }

        // Turns the picture according to EXIF before EXIF is dropped. The flattening is for PNG
        // files with transparency.
        const { data, info } = await source
          .rotate()
          .resize({ width: 1600, height: 3200, fit: 'inside', withoutEnlargement: true })
          .flatten({ background: '#ffffff' })
          .toColourspace('srgb')
          .raw()
          .toBuffer({ resolveWithObject: true });

        const raw = { width: info.width, height: info.height, channels: info.channels };
        const files: ProcessedImage['files'] = [];
        for (const variant of Object.keys(VARIANTS) as ImageVariant[]) {
          files.push({
            variant,
            data: await VARIANTS[variant].render(sharp(data, { raw })).toBuffer(),
          });
        }
        return { width: info.width, height: info.height, files };
      } catch (error) {
        if (error instanceof AppError) throw error;
        throw invalidImage(NOT_AN_IMAGE);
      }
    });
  }

  private async limited<T>(task: () => Promise<T>): Promise<T> {
    if (this.active >= MAX_CONCURRENT) {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    this.active += 1;
    try {
      return await task();
    } finally {
      this.active -= 1;
      this.waiting.shift()?.();
    }
  }
}

function invalidImage(message: string): AppError {
  return new AppError(415, 'INVALID_IMAGE', message, [{ path: 'file', message }]);
}

function hasAllowedSignature(data: Buffer): boolean {
  const startsWith = (bytes: number[], offset = 0) =>
    data.length >= offset + bytes.length && bytes.every((byte, i) => data[offset + i] === byte);

  const isJpeg = startsWith([0xff, 0xd8, 0xff]);
  const isPng = startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const isWebp = startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8);
  return isJpeg || isPng || isWebp;
}
