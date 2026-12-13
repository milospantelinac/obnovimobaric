import { Body, Controller, Get, HttpCode, Module, Post, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AdminVisit, Paginated, VisitSummary } from '@obnovimo/shared';
import {
  type VisitData,
  type VisitListQuery,
  visitListQuerySchema,
  visitSchema,
  type VisitSummaryQuery,
  visitSummaryQuerySchema,
} from '@obnovimo/shared/schemas';
import type { Request } from 'express';
import { type AuthContext, OptionalUser, Public, Roles } from '../common/http/decorators.js';
import { ApiNoContent, ApiResult } from '../common/openapi/api-result.js';
import { CountryFinder } from './country-finder.js';
import { VisitsService } from './visits.service.js';

@ApiTags('visits')
@Controller('visits')
class VisitsController {
  constructor(private readonly visits: VisitsService) {}

  @Public()
  @Post()
  @HttpCode(204)
  @ApiOperation({ summary: 'A public page was opened. Programs and administrators do not count' })
  @ApiNoContent()
  async record(
    @Req() request: Request,
    @OptionalUser() user: AuthContext | null,
    @Body({ schema: visitSchema }) data: VisitData,
  ): Promise<void> {
    if (user?.roles.includes('ADMIN')) return;
    await this.visits.record(data, request.ip, request.header('user-agent'));
  }
}

@ApiTags('admin')
@Roles('ADMIN')
@Controller('admin/visits')
class AdminVisitsController {
  constructor(private readonly visits: VisitsService) {}

  @Get()
  @ApiOperation({ summary: 'Single visits, the newest first' })
  @ApiResult('AdminVisit', { page: true })
  list(
    @Query({ schema: visitListQuerySchema }) query: VisitListQuery,
  ): Promise<Paginated<AdminVisit>> {
    return this.visits.list(query);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Visits over time, by country, source and device' })
  @ApiResult('VisitSummary')
  summary(
    @Query({ schema: visitSummaryQuerySchema }) query: VisitSummaryQuery,
  ): Promise<VisitSummary> {
    return this.visits.summarize(query);
  }
}

@Module({
  controllers: [VisitsController, AdminVisitsController],
  providers: [CountryFinder, VisitsService],
})
export class VisitsModule {}
