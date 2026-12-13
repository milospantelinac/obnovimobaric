import { Controller, Get, Module, Param, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IMAGE_VARIANTS, type ImageVariant } from '@obnovimo/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { AppError } from '../common/errors/app-error.js';
import { type AuthContext, OptionalUser, Public } from '../common/http/decorators.js';
import { ID } from '../common/http/params.js';
import { MINUTE } from '../common/http/rate-limit.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { PUBLIC_PROJECT } from '../projects/project.includes.js';
import { ImageProcessor } from './image-processor.js';
import { MediaDeliveryService } from './media-delivery.service.js';
import { StorageService } from './storage.service.js';

const VARIANT = { schema: z.enum(IMAGE_VARIANTS) };

@ApiTags('media')
@Controller('media')
class MediaController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: MediaDeliveryService,
  ) {}

  /** Visitors see photographs of public projects. Owners and administrators see the rest, too. */
  @Public()
  @Throttle({ default: { limit: 1200, ttl: MINUTE } })
  @Get(':imageId/:variant')
  @ApiOperation({ summary: 'One size of a photograph' })
  @ApiOkResponse({ content: { 'image/webp': {}, 'image/jpeg': {} } })
  async image(
    @Param('imageId', ID) imageId: string,
    @Param('variant', VARIANT) variant: ImageVariant,
    @OptionalUser() user: AuthContext | null,
    @Res() response: Response,
  ): Promise<void> {
    const image = await this.prisma.projectImage.findFirst({
      where: user?.roles.includes('ADMIN')
        ? { id: imageId }
        : {
            id: imageId,
            OR: [
              { hiddenAt: null, project: PUBLIC_PROJECT },
              ...(user ? [{ project: { ownerId: user.userId } }] : []),
            ],
          },
      select: { storageKey: true },
    });
    if (!image) throw AppError.notFound('Fotografija ne postoji.');
    await this.delivery.send(response, image.storageKey, variant);
  }
}

@Module({
  controllers: [MediaController],
  providers: [ImageProcessor, StorageService, MediaDeliveryService],
  exports: [ImageProcessor, StorageService, MediaDeliveryService],
})
export class MediaModule {}
