import { randomUUID } from 'node:crypto';
import { access, constants, mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { IMAGE_VARIANTS, type ImageVariant } from '@obnovimo/shared';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import { type ProcessedImage, VARIANTS } from './image-processor.js';

const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Photographs on a disk volume: <root>/<first two characters>/<random key>/<variant>.<extension>
 *
 * Names are random and chosen here. Nothing the user sends, not even the file name, ever becomes part
 * of a path.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  readonly root: string;

  constructor(@Inject(ENV) env: Env) {
    this.root = resolve(env.UPLOAD_DIR);
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.root, { recursive: true });
  }

  /** Returns the key under which the files can be found. */
  async save(files: ProcessedImage['files']): Promise<string> {
    const key = randomUUID();
    const temporary = join(this.root, `.incoming-${key}`);
    try {
      await mkdir(temporary, { recursive: true });
      for (const { variant, data } of files) {
        await writeFile(join(temporary, fileName(variant)), data, { mode: 0o640 });
      }
      // The directory appears under its final name only when it is complete.
      await mkdir(join(this.root, key.slice(0, 2)), { recursive: true });
      await rename(temporary, join(this.root, key.slice(0, 2), key));
    } catch (error) {
      await rm(temporary, { recursive: true, force: true });
      throw error;
    }
    return key;
  }

  async remove(key: string): Promise<void> {
    await rm(join(this.root, directory(key)), { recursive: true, force: true });
  }

  /** Path relative to the storage root, with forward slashes. Also used for X-Accel-Redirect. */
  relativePath(key: string, variant: ImageVariant): string {
    return `${directory(key)}/${fileName(variant)}`;
  }

  async isWritable(): Promise<boolean> {
    try {
      await access(this.root, constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Deletes files that no database row points to, for example after a crash between two steps. Young
   * files are left alone, because their transaction may still be running.
   */
  async removeOrphans(isKnown: (keys: string[]) => Promise<Set<string>>): Promise<number> {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    let removed = 0;

    for (const entry of await readdir(this.root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const path = join(this.root, entry.name);

      if (entry.name.startsWith('.incoming-')) {
        if ((await stat(path)).mtimeMs < cutoff) await rm(path, { recursive: true, force: true });
        continue;
      }

      const keys = (await readdir(path)).filter((name) => KEY.test(name));
      const known = await isKnown(keys);
      for (const key of keys) {
        if (known.has(key) || (await stat(join(path, key))).mtimeMs >= cutoff) continue;
        await this.remove(key);
        removed += 1;
      }
    }
    if (removed > 0) this.logger.log(`Removed ${removed} orphaned photographs`);
    return removed;
  }
}

function directory(key: string): string {
  if (!KEY.test(key)) throw new Error('Invalid storage key');
  return `${key.slice(0, 2)}/${key}`;
}

function fileName(variant: ImageVariant): string {
  if (!IMAGE_VARIANTS.includes(variant)) throw new Error('Invalid image variant');
  return `${variant}.${VARIANTS[variant].extension}`;
}
