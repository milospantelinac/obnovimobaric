import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { OwnProvider, Paginated, ProviderCard, RevealedContact } from '@obnovimo/shared';
import {
  type ProviderData,
  type ProviderQuery,
  providerQuerySchema,
  providerSchema,
  providerVisibilitySchema,
} from '@obnovimo/shared/schemas';
import { Captcha } from '../captcha/captcha.guard.js';
import { type AuthContext, CurrentUser, Public } from '../common/http/decorators.js';
import { ID } from '../common/http/params.js';
import { RevealsPhone } from '../common/http/rate-limit.js';
import { ApiNoContent, ApiResult } from '../common/openapi/api-result.js';
import { ProvidersService } from './providers.service.js';

@ApiTags('providers')
@Controller('providers')
class ProvidersController {
  constructor(private readonly providers: ProvidersService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Companies and people who offer help, in alphabetical order' })
  @ApiResult('ProviderCard', { page: true })
  list(
    @Query({ schema: providerQuerySchema }) query: ProviderQuery,
  ): Promise<Paginated<ProviderCard>> {
    return this.providers.list(query);
  }

  @Get('mine')
  @ApiOperation({ summary: 'The offer of the signed-in user. 404 if there is none yet' })
  @ApiResult('OwnProvider')
  mine(@CurrentUser() user: AuthContext): Promise<OwnProvider> {
    return this.providers.getOwn(user);
  }

  @Captcha()
  @Put('mine')
  @ApiOperation({
    summary: 'Create or change the offer',
    description: 'A new name, text, area or phone number is reviewed before it is shown.',
  })
  @ApiResult('OwnProvider')
  save(
    @CurrentUser() user: AuthContext,
    @Body({ schema: providerSchema }) data: ProviderData,
  ): Promise<OwnProvider> {
    return this.providers.save(user, data);
  }

  @Patch('mine')
  @ApiOperation({ summary: 'Take the offer off the list for a while, or put it back' })
  @ApiResult('OwnProvider')
  setActive(
    @CurrentUser() user: AuthContext,
    @Body({ schema: providerVisibilitySchema }) { isActive }: { isActive: boolean },
  ): Promise<OwnProvider> {
    return this.providers.setActive(user, isActive);
  }

  @Delete('mine')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete the offer and withdraw the consent' })
  @ApiNoContent()
  async remove(@CurrentUser() user: AuthContext): Promise<void> {
    await this.providers.remove(user);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'One published offer' })
  @ApiResult('ProviderCard')
  get(@Param('id', ID) id: string): Promise<ProviderCard> {
    return this.providers.getPublic(id);
  }

  @Public()
  @RevealsPhone()
  @Post(':id/contact/reveal')
  @HttpCode(200)
  @ApiOperation({ summary: 'The phone number. A POST, so that crawlers never trigger it' })
  @ApiResult('RevealedContact')
  reveal(@Param('id', ID) id: string): Promise<RevealedContact> {
    return this.providers.reveal(id);
  }
}

@Module({ controllers: [ProvidersController], providers: [ProvidersService] })
export class ProvidersModule {}
