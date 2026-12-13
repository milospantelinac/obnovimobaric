import { Controller, Get, Logger, Module, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../common/http/decorators.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { MediaModule } from '../media/media.module.js';
import { StorageService } from '../media/storage.service.js';

const DATABASE_TIMEOUT_MS = 3_000;

interface Readiness {
  status: 'ok' | 'error';
  checks: { database: boolean; storage: boolean };
}

const LIVE = {
  type: 'object',
  required: ['status'],
  properties: { status: { type: 'string', enum: ['ok'] } },
};

const READINESS = {
  type: 'object',
  required: ['status', 'checks'],
  properties: {
    status: { type: 'string', enum: ['ok', 'error'] },
    checks: {
      type: 'object',
      required: ['database', 'storage'],
      properties: { database: { type: 'boolean' }, storage: { type: 'boolean' } },
    },
  },
};

@ApiTags('health')
@Public()
@SkipThrottle({ default: true, phone: true })
@Controller('health')
class HealthController {
  private readonly logger = new Logger('Health');

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'The process is running' })
  @ApiResponse({ status: 200, schema: LIVE })
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('ready')
  @ApiOperation({ summary: 'The database answers and photographs can be stored' })
  @ApiResponse({ status: 200, schema: READINESS })
  @ApiResponse({ status: 503, schema: READINESS, description: 'See which check failed' })
  async ready(@Res({ passthrough: true }) response: Response): Promise<Readiness> {
    const [database, storage] = await Promise.all([
      this.isDatabaseReachable(),
      this.storage.isWritable(),
    ]);
    const isReady = database && storage;
    if (!isReady) {
      this.logger.warn({ database, storage }, 'Not ready');
      response.status(503);
    }
    return { status: isReady ? 'ok' : 'error', checks: { database, storage } };
  }

  private async isDatabaseReachable(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), DATABASE_TIMEOUT_MS);
    });
    const query = this.prisma.$queryRaw`SELECT 1`.then(
      () => true,
      () => false,
    );
    try {
      return await Promise.race([query, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}

@Module({ imports: [MediaModule], controllers: [HealthController] })
export class HealthModule {}
