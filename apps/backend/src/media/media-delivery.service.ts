import { Inject, Injectable } from '@nestjs/common';
import type { ImageVariant } from '@obnovimo/shared';
import type { Response } from 'express';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import { AppError } from '../common/errors/app-error.js';
import { VARIANTS } from './image-processor.js';
import { StorageService } from './storage.service.js';

/** Matches the internal location in infrastructure/nginx. Not reachable from outside. */
const INTERNAL_LOCATION = '/_uploads/';

/** Sends a stored photograph after somebody else has decided that this person may see it. */
@Injectable()
export class MediaDeliveryService {
  constructor(
    private readonly storage: StorageService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async send(response: Response, storageKey: string, variant: ImageVariant): Promise<void> {
    response.set({
      'Content-Type': VARIANTS[variant].contentType,
      'Content-Disposition': 'inline',
      // An image never changes under its ID. "private" keeps it out of shared caches, so that a
      // withdrawn photograph is withdrawn.
      'Cache-Control': 'private, max-age=86400',
    });

    const path = this.storage.relativePath(storageKey, variant);
    if (this.env.MEDIA_ACCEL_REDIRECT) {
      response.set('X-Accel-Redirect', `${INTERNAL_LOCATION}${path}`).end();
      return;
    }

    await new Promise<void>((resolve, reject) => {
      response.sendFile(path, { root: this.storage.root, cacheControl: false }, (error) => {
        // A visitor who leaves the page in the middle of a download isn't an error.
        if (!error || response.headersSent) resolve();
        else reject(AppError.notFound('Fotografija ne postoji.'));
      });
    });
  }
}
