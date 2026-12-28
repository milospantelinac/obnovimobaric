import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Module,
  Param,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  CategorySummary,
  DirectoryRequirement,
  OwnerRequirement,
  Paginated,
} from '@obnovimo/shared';
import {
  arrangementSchema,
  type DirectoryQuery,
  directoryQuerySchema,
  type RequirementData,
  requirementSchema,
} from '@obnovimo/shared/schemas';
import { Captcha } from '../captcha/captcha.guard.js';
import { type AuthContext, CurrentUser, Public } from '../common/http/decorators.js';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';
import { ID } from '../common/http/params.js';
import { HOUR } from '../common/http/rate-limit.js';
import { ApiNoContent, ApiResult } from '../common/openapi/api-result.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { needsWorkbook, XLSX_TYPE } from './needs-workbook.js';
import { RequirementDirectoryService } from './requirement-directory.service.js';
import { RequirementStateService } from './requirement-state.service.js';
import { RequirementsService } from './requirements.service.js';

@ApiTags('requirements')
@Controller('requirements')
class RequirementsController {
  constructor(
    private readonly directory: RequirementDirectoryService,
    private readonly requirements: RequirementsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @Get('all')
  @ApiOperation({
    summary: 'Everything that is still needed, on one page',
    description: 'For companies and organizations that prepare a larger donation.',
  })
  @ApiResult('DirectoryRequirement', { list: true })
  all(): Promise<DirectoryRequirement[]> {
    return this.directory.listAll();
  }

  @Public()
  @Throttle({ default: { limit: 60, ttl: HOUR } })
  @Get('export.xlsx')
  @Header('Content-Type', XLSX_TYPE)
  @Header('Content-Disposition', 'attachment; filename="potrebe-porodica.xlsx"')
  @ApiOperation({ summary: 'The same list as an Excel file' })
  @ApiProduces(XLSX_TYPE)
  async download(): Promise<StreamableFile> {
    return new StreamableFile(needsWorkbook(await this.directory.listAll(), this.env.SITE_URL));
  }

  @Public()
  @Get('materials')
  @ApiOperation({ summary: 'Materials that are still needed, across all projects' })
  @ApiResult('DirectoryRequirement', { page: true })
  materials(
    @Query({ schema: directoryQuerySchema }) query: DirectoryQuery,
  ): Promise<Paginated<DirectoryRequirement>> {
    return this.directory.list('MATERIAL', query);
  }

  @Public()
  @Get('materials/summary')
  @ApiOperation({ summary: 'Outstanding quantities per category and unit' })
  @ApiResult('CategorySummary', { list: true })
  materialSummary(): Promise<CategorySummary[]> {
    return this.directory.summarize('MATERIAL');
  }

  @Public()
  @Get('services')
  @ApiOperation({ summary: 'Services that are still needed, across all projects' })
  @ApiResult('DirectoryRequirement', { page: true })
  services(
    @Query({ schema: directoryQuerySchema }) query: DirectoryQuery,
  ): Promise<Paginated<DirectoryRequirement>> {
    return this.directory.list('SERVICE', query);
  }

  @Public()
  @Get('services/summary')
  @ApiOperation({ summary: 'Number of families per kind of service' })
  @ApiResult('CategorySummary', { list: true })
  serviceSummary(): Promise<CategorySummary[]> {
    return this.directory.summarize('SERVICE');
  }

  @Captcha()
  @Put(':id')
  @ApiOperation({
    summary: 'Change a need',
    description: 'The quantity can’t go below what has already been confirmed.',
  })
  @ApiResult('OwnerRequirement')
  update(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: requirementSchema }) data: RequirementData,
  ): Promise<OwnerRequirement> {
    return this.requirements.update(user, id, data);
  }

  @Post(':id/arrangement')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Say that somebody has agreed to bring this, or that nobody has',
    description: 'Only a label for visitors. Quantities change when the help is confirmed.',
  })
  @ApiResult('OwnerRequirement')
  setArranged(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: arrangementSchema }) { arranged }: { arranged: boolean },
  ): Promise<OwnerRequirement> {
    return this.requirements.setArranged(user, id, arranged);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Mark a need as no longer needed' })
  @ApiResult('OwnerRequirement')
  cancel(@CurrentUser() user: AuthContext, @Param('id', ID) id: string): Promise<OwnerRequirement> {
    return this.requirements.cancel(user, id);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  @ApiOperation({ summary: 'Bring back a need that was cancelled' })
  @ApiResult('OwnerRequirement')
  reopen(@CurrentUser() user: AuthContext, @Param('id', ID) id: string): Promise<OwnerRequirement> {
    return this.requirements.reopen(user, id);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a need that nobody has responded to' })
  @ApiNoContent()
  async delete(@CurrentUser() user: AuthContext, @Param('id', ID) id: string): Promise<void> {
    await this.requirements.delete(user, id);
  }
}

@ApiTags('requirements')
@Controller('projects/:id/requirements')
class ProjectRequirementsController {
  constructor(private readonly requirements: RequirementsService) {}

  @Captcha()
  @Post()
  @ApiOperation({ summary: 'Add a material or a service that the family needs' })
  @ApiResult('OwnerRequirement', { status: 201 })
  create(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: requirementSchema }) data: RequirementData,
  ): Promise<OwnerRequirement> {
    return this.requirements.create(user, id, data);
  }
}

@Module({
  imports: [ProjectsModule],
  controllers: [RequirementsController, ProjectRequirementsController],
  providers: [RequirementDirectoryService, RequirementStateService, RequirementsService],
  exports: [RequirementStateService],
})
export class RequirementsModule {}
