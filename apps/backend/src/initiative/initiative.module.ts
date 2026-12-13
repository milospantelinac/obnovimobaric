import { Controller, Get, Module } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { InitiativeInfo } from '@obnovimo/shared';
import { Public } from '../common/http/decorators.js';
import { ApiResult } from '../common/openapi/api-result.js';
import { InitiativeService } from './initiative.service.js';

@ApiTags('initiative')
@Controller('initiative')
class InitiativeController {
  constructor(private readonly initiative: InitiativeService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Name of the initiative and the settlements it covers' })
  @ApiResult('InitiativeInfo')
  async get(): Promise<InitiativeInfo> {
    const { slug, name, isDemo, settlements } = await this.initiative.current();
    return { slug, name, isDemo, settlements };
  }
}

@Module({
  controllers: [InitiativeController],
  providers: [InitiativeService],
  exports: [InitiativeService],
})
export class InitiativeModule {}
