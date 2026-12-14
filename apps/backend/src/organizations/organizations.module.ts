import {
  Body,
  Controller,
  Delete,
  Get,
  Module,
  Param,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  LIMITS,
  type OrganizationCard,
  type OwnOrganization,
  type Paginated,
  type PublicOrganization,
} from '@obnovimo/shared';
import {
  type OrganizationData,
  organizationSchema,
  type PageQuery,
  pageQuerySchema,
} from '@obnovimo/shared/schemas';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { Captcha } from '../captcha/captcha.guard.js';
import { AppError } from '../common/errors/app-error.js';
import { type AuthContext, CurrentUser, OptionalUser, Public } from '../common/http/decorators.js';
import { SLUG } from '../common/http/params.js';
import { HOUR } from '../common/http/rate-limit.js';
import { ApiResult } from '../common/openapi/api-result.js';
import { MediaDeliveryService } from '../media/media-delivery.service.js';
import { MediaModule } from '../media/media.module.js';
import { OrganizationsService } from './organizations.service.js';

@ApiTags('organizations')
@Controller('organizations')
class OrganizationsController {
  constructor(
    private readonly organizations: OrganizationsService,
    private readonly delivery: MediaDeliveryService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Organizations that agreed to be named, in alphabetical order' })
  @ApiResult('OrganizationCard', { page: true })
  list(@Query({ schema: pageQuerySchema }) query: PageQuery): Promise<Paginated<OrganizationCard>> {
    return this.organizations.listRecognized(query);
  }

  @Get('mine')
  @ApiOperation({ summary: 'The profile of the signed-in user. 404 if there is none yet' })
  @ApiResult('OwnOrganization')
  mine(@CurrentUser() user: AuthContext): Promise<OwnOrganization> {
    return this.organizations.getOwn(user);
  }

  @Captcha()
  @Put('mine')
  @ApiOperation({
    summary: 'Create or change the profile',
    description: 'A new name, description, website or contact is reviewed before it is shown.',
  })
  @ApiResult('OwnOrganization')
  save(
    @CurrentUser() user: AuthContext,
    @Body({ schema: organizationSchema }) data: OrganizationData,
  ): Promise<OwnOrganization> {
    return this.organizations.save(user, data);
  }

  @Throttle({ default: { limit: 20, ttl: HOUR } })
  @Post('mine/logo')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: LIMITS.imageBytes, files: 1, fields: 0 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Upload a logo' })
  @ApiResult('OwnOrganization', { status: 201 })
  saveLogo(
    @CurrentUser() user: AuthContext,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<OwnOrganization> {
    if (!file) throw AppError.field('file', 'Izaberite sliku.');
    return this.organizations.saveLogo(user, file.buffer);
  }

  @Delete('mine/logo')
  @ApiOperation({ summary: 'Remove the logo' })
  @ApiResult('OwnOrganization')
  deleteLogo(@CurrentUser() user: AuthContext): Promise<OwnOrganization> {
    return this.organizations.deleteLogo(user);
  }

  @Public()
  @Get(':slug')
  @ApiOperation({ summary: 'A published profile' })
  @ApiResult('PublicOrganization')
  get(@Param('slug', SLUG) slug: string): Promise<PublicOrganization> {
    return this.organizations.getPublic(slug);
  }

  @Public()
  @Get(':slug/logo')
  @ApiOperation({ summary: 'The logo' })
  @ApiOkResponse({ content: { 'image/webp': {} } })
  async logo(
    @OptionalUser() user: AuthContext | null,
    @Param('slug', SLUG) slug: string,
    @Res() response: Response,
  ): Promise<void> {
    await this.delivery.send(response, await this.organizations.logoKey(slug, user), 'small');
  }
}

@Module({
  imports: [MediaModule],
  controllers: [OrganizationsController],
  providers: [OrganizationsService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
