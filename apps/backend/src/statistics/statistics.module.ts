import { Controller, Get, Module } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { PublicStatistics } from '@obnovimo/shared';
import { Public } from '../common/http/decorators.js';
import { ApiResult } from '../common/openapi/api-result.js';
import { StatisticsService } from './statistics.service.js';

@ApiTags('statistics')
@Controller('statistics')
class StatisticsController {
  constructor(private readonly statistics: StatisticsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Public figures, counted from the database at most a minute ago' })
  @ApiResult('PublicStatistics')
  get(): Promise<PublicStatistics> {
    return this.statistics.publicStatistics();
  }
}

@Module({
  controllers: [StatisticsController],
  providers: [StatisticsService],
  exports: [StatisticsService],
})
export class StatisticsModule {}
