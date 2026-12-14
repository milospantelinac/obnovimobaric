import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  LIMITS,
  type OwnerImage,
  type OwnerProject,
  type OwnerProjectSummary,
  type OwnerProjectUpdate,
  type Paginated,
  type ProjectCard,
  type ProjectDetail,
  type PublicProjectUpdate,
  type RevealedContact,
  type SitemapEntry,
} from '@obnovimo/shared';
import {
  createProjectSchema,
  type OrderImagesInput,
  orderImagesSchema,
  type PageQuery,
  pageQuerySchema,
  type ProjectActionInput,
  projectActionSchema,
  type ProjectContactData,
  projectContactSchema,
  type ProjectDraftData,
  projectDraftSchema,
  type ProjectListQuery,
  projectListQuerySchema,
  projectUpdateSchema,
  updateImageSchema,
  uploadImageSchema,
  type z,
} from '@obnovimo/shared/schemas';
import { memoryStorage } from 'multer';
import { Captcha } from '../captcha/captcha.guard.js';
import { AppError } from '../common/errors/app-error.js';
import { type AuthContext, CurrentUser, Public } from '../common/http/decorators.js';
import { ID, ID_OR_SLUG } from '../common/http/params.js';
import { HOUR, RevealsPhone } from '../common/http/rate-limit.js';
import { ApiNoContent, ApiResult } from '../common/openapi/api-result.js';
import { ProjectContactService } from './project-contact.service.js';
import { ProjectDirectoryService } from './project-directory.service.js';
import { ProjectImagesService } from './project-images.service.js';
import { ProjectUpdatesService } from './project-updates.service.js';
import { ProjectsService } from './projects.service.js';

@ApiTags('projects')
@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly directory: ProjectDirectoryService,
    private readonly projects: ProjectsService,
    private readonly contacts: ProjectContactService,
    private readonly updates: ProjectUpdatesService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Published projects',
    description: 'Without `status`, only projects that still need help are returned.',
  })
  @ApiResult('ProjectCard', { page: true })
  list(
    @Query({ schema: projectListQuerySchema }) query: ProjectListQuery,
  ): Promise<Paginated<ProjectCard>> {
    return this.directory.list(query);
  }

  @Public()
  @Get('sitemap')
  @ApiOperation({ summary: 'Addresses of all public projects, for the sitemap' })
  @ApiResult('SitemapEntry', { list: true })
  sitemap(): Promise<SitemapEntry[]> {
    return this.directory.sitemap();
  }

  @Get('mine')
  @ApiOperation({ summary: 'Projects of the signed-in user' })
  @ApiResult('OwnerProjectSummary', { list: true })
  mine(@CurrentUser() user: AuthContext): Promise<OwnerProjectSummary[]> {
    return this.projects.listOwn(user);
  }

  @Public()
  @Get(':idOrSlug')
  @ApiOperation({
    summary: 'A published project',
    description:
      'Never contains a phone number. Answers 410 if the project was public and no longer is.',
  })
  @ApiResult('ProjectDetail')
  get(@Param('idOrSlug', ID_OR_SLUG) idOrSlug: string): Promise<ProjectDetail> {
    return this.directory.get(idOrSlug);
  }

  @Public()
  @Get(':id/updates')
  @ApiOperation({ summary: 'Timeline of a published project' })
  @ApiResult('PublicProjectUpdate', { page: true })
  listUpdates(
    @Param('id', ID) id: string,
    @Query({ schema: pageQuerySchema }) query: PageQuery,
  ): Promise<Paginated<PublicProjectUpdate>> {
    return this.updates.list(id, query);
  }

  @Public()
  @RevealsPhone()
  @Post(':id/contact/reveal')
  @HttpCode(200)
  @ApiOperation({
    summary: 'The phone number, if the family agreed to publish it',
    description: 'A POST, so that crawlers and link previews never trigger it. Rate limited.',
  })
  @ApiResult('RevealedContact')
  reveal(@Param('id', ID) id: string): Promise<RevealedContact> {
    return this.contacts.reveal(id);
  }

  @Captcha()
  @Post()
  @ApiOperation({ summary: 'Start a project. It stays private until it has been reviewed' })
  @ApiResult('OwnerProject', { status: 201 })
  create(
    @CurrentUser() user: AuthContext,
    @Body({ schema: createProjectSchema }) { contact }: { contact: ProjectContactData },
  ): Promise<OwnerProject> {
    return this.projects.create(user, contact);
  }

  @Get(':id/manage')
  @ApiOperation({ summary: 'Everything the owner can see and change' })
  @ApiResult('OwnerProject')
  manage(@CurrentUser() user: AuthContext, @Param('id', ID) id: string): Promise<OwnerProject> {
    return this.projects.getOwn(user, id);
  }

  @Captcha()
  @Put(':id')
  @ApiOperation({ summary: 'Save the description. Unfinished drafts are accepted' })
  @ApiResult('OwnerProject')
  update(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: projectDraftSchema }) data: ProjectDraftData,
  ): Promise<OwnerProject> {
    return this.projects.updateDetails(user, id, data);
  }

  @Captcha()
  @Post(':id/transition')
  @HttpCode(200)
  @ApiOperation({ summary: 'Submit, start, complete, hide, show again or archive a project' })
  @ApiResult('OwnerProject')
  transition(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: projectActionSchema }) input: ProjectActionInput,
  ): Promise<OwnerProject> {
    return this.projects.perform(user, id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a project that was never published' })
  @ApiNoContent()
  async delete(@CurrentUser() user: AuthContext, @Param('id', ID) id: string): Promise<void> {
    await this.projects.deleteDraft(user, id);
  }

  @Captcha()
  @Put(':id/contact')
  @ApiOperation({ summary: 'Public contact details, and the consent to show a phone number' })
  @ApiResult('OwnerProject')
  async updateContact(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: projectContactSchema }) data: ProjectContactData,
  ): Promise<OwnerProject> {
    await this.contacts.update(user, id, data);
    return this.projects.getOwn(user, id);
  }

  @Delete(':id/contact/phone')
  @ApiOperation({ summary: 'Withdraw the consent and delete the public phone number' })
  @ApiResult('OwnerProject')
  async withdrawPhone(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
  ): Promise<OwnerProject> {
    await this.contacts.withdraw(user, id);
    return this.projects.getOwn(user, id);
  }

  @Get(':id/manage/updates')
  @ApiOperation({ summary: 'The whole timeline for its owner, also while the project is hidden' })
  @ApiResult('OwnerProjectUpdate', { page: true })
  listOwnUpdates(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Query({ schema: pageQuerySchema }) query: PageQuery,
  ): Promise<Paginated<OwnerProjectUpdate>> {
    return this.updates.listOwn(user, id, query);
  }

  @Captcha()
  @Post(':id/updates')
  @ApiOperation({ summary: 'Publish news about the rebuilding' })
  @ApiResult('PublicProjectUpdate', { status: 201 })
  createUpdate(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: projectUpdateSchema }) data: z.output<typeof projectUpdateSchema>,
  ): Promise<PublicProjectUpdate> {
    return this.updates.create(user, id, data);
  }

  @Delete(':id/updates/:updateId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete news' })
  @ApiNoContent()
  async deleteUpdate(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Param('updateId', ID) updateId: string,
  ): Promise<void> {
    await this.updates.delete(user, id, updateId);
  }
}

@ApiTags('projects')
@Controller('projects/:id/images')
export class ProjectImagesController {
  constructor(private readonly images: ProjectImagesService) {}

  @Throttle({ default: { limit: 120, ttl: HOUR } })
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: LIMITS.imageBytes, files: 1, fields: 5, fieldSize: 4_000 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        kind: { type: 'string', enum: ['BEFORE', 'PROGRESS', 'AFTER'] },
        alt: { type: 'string' },
        updateId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiOperation({
    summary: 'Upload one photograph',
    description:
      'JPEG, PNG or WebP, up to 12 MB. The file is decoded and encoded again, which removes the ' +
      'GPS position and all other metadata.',
  })
  @ApiResult('OwnerImage', { status: 201 })
  upload(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body({ schema: uploadImageSchema }) data: z.output<typeof uploadImageSchema>,
  ): Promise<OwnerImage> {
    if (!file) throw AppError.field('file', 'Izaberite fotografiju.');
    return this.images.upload(user, id, file.buffer, data);
  }

  @Put('order')
  @ApiOperation({ summary: 'Arrange photographs and choose the cover' })
  @ApiResult('OwnerImage', { list: true })
  reorder(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: orderImagesSchema }) data: OrderImagesInput,
  ): Promise<OwnerImage[]> {
    return this.images.reorder(user, id, data);
  }

  @Captcha()
  @Patch(':imageId')
  @ApiOperation({ summary: 'Describe a photograph, or pair it with the one taken before' })
  @ApiResult('OwnerImage')
  update(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Param('imageId', ID) imageId: string,
    @Body({ schema: updateImageSchema }) data: z.output<typeof updateImageSchema>,
  ): Promise<OwnerImage> {
    return this.images.update(user, id, imageId, data);
  }

  @Delete(':imageId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a photograph and its files' })
  @ApiNoContent()
  async delete(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Param('imageId', ID) imageId: string,
  ): Promise<void> {
    await this.images.delete(user, id, imageId);
  }
}
