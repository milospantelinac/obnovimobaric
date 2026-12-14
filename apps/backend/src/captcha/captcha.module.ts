import { Controller, Get, Module } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { CaptchaChallenge } from '@obnovimo/shared';
import { Public } from '../common/http/decorators.js';
import { ApiResult } from '../common/openapi/api-result.js';
import { CaptchaService } from './captcha.service.js';

@ApiTags('captcha')
@Controller('captcha')
class CaptchaController {
  constructor(private readonly captcha: CaptchaService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'A challenge that a browser solves before it sends a form',
    description:
      'Find the whole number from 0 to `max` for which the SHA-256 of `salt:number`, written in ' +
      'hexadecimal, equals `challenge`. A solution is valid for ten minutes and for one request.',
  })
  @ApiResult('CaptchaChallenge')
  challenge(): CaptchaChallenge {
    return this.captcha.create();
  }
}

@Module({
  controllers: [CaptchaController],
  providers: [CaptchaService],
  exports: [CaptchaService],
})
export class CaptchaModule {}
