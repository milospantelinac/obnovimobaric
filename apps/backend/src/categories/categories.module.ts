import { Controller, Get, Module, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CategoryInfo } from '@obnovimo/shared';
import { categoryQuerySchema, type z } from '@obnovimo/shared/schemas';
import { Public } from '../common/http/decorators.js';
import { ApiResult } from '../common/openapi/api-result.js';
import { CategoriesService } from './categories.service.js';

@ApiTags('categories')
@Controller('categories')
class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Categories of materials and services' })
  @ApiResult('CategoryInfo', { list: true })
  list(
    @Query({ schema: categoryQuerySchema }) { type }: z.output<typeof categoryQuerySchema>,
  ): Promise<CategoryInfo[]> {
    return this.categories.list(type);
  }
}

@Module({
  controllers: [CategoriesController],
  providers: [CategoriesService],
  exports: [CategoriesService],
})
export class CategoriesModule {}
