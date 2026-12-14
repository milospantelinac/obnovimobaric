import { Body, Controller, HttpCode, Injectable, Module, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { type ReportData, reportSchema } from '@obnovimo/shared/schemas';
import { Captcha } from '../captcha/captcha.guard.js';
import { AppError } from '../common/errors/app-error.js';
import { Public } from '../common/http/decorators.js';
import { HOUR } from '../common/http/rate-limit.js';
import { ApiNoContent } from '../common/openapi/api-result.js';
import { PrismaService } from '../common/prisma/prisma.service.js';

@Injectable()
class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: ReportData): Promise<void> {
    await this.prisma.abuseReport.create({
      data: {
        projectId: data.projectSlug ? await this.projectId(data.projectSlug) : null,
        organizationId: data.organizationSlug
          ? await this.organizationId(data.organizationSlug)
          : null,
        providerId: data.providerId ? await this.providerId(data.providerId) : null,
        reason: data.reason,
        description: data.description,
        reporterContact: data.contact ?? null,
      },
    });
  }

  /** Also finds a project that has been hidden since. The report about it may still matter. */
  private async projectId(slug: string): Promise<string> {
    const project = await this.prisma.reconstructionProject.findFirst({
      where: { slug, publishedAt: { not: null } },
      select: { id: true },
    });
    if (!project) throw AppError.field('projectSlug', 'Projekat ne postoji.');
    return project.id;
  }

  private async organizationId(slug: string): Promise<string> {
    const organization = await this.prisma.organization.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!organization) throw AppError.field('organizationSlug', 'Organizacija ne postoji.');
    return organization.id;
  }

  private async providerId(id: string): Promise<string> {
    const provider = await this.prisma.helpProvider.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!provider) throw AppError.field('providerId', 'Ova ponuda pomoći više nije na spisku.');
    return provider.id;
  }
}

@ApiTags('reports')
@Controller('reports')
class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: HOUR } })
  @Captcha()
  @Post()
  @HttpCode(204)
  @ApiOperation({ summary: 'Report a problem. Nobody has to leave a name' })
  @ApiNoContent()
  async create(@Body({ schema: reportSchema }) data: ReportData): Promise<void> {
    await this.reports.create(data);
  }
}

@Module({ controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
