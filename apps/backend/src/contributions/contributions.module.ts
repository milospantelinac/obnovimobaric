import { Body, Controller, Get, HttpCode, Module, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  BulkOfferResult,
  DonorOffer,
  OwnerContribution,
  OwnerOffer,
  Paginated,
} from '@obnovimo/shared';
import {
  type BulkOfferData,
  bulkOfferSchema,
  cancelOfferByTokenSchema,
  type ConfirmContributionData,
  confirmContributionSchema,
  type OfferData,
  offerSchema,
  type PageQuery,
  pageQuerySchema,
  type RespondToOfferData,
  respondToOfferSchema,
  voidContributionSchema,
} from '@obnovimo/shared/schemas';
import { StartsSession } from '../auth/guards.js';
import { Captcha } from '../captcha/captcha.guard.js';
import { type AuthContext, CurrentUser, OptionalUser, Public } from '../common/http/decorators.js';
import { ID } from '../common/http/params.js';
import { HOUR } from '../common/http/rate-limit.js';
import { ApiNoContent, ApiResult } from '../common/openapi/api-result.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { RequirementsModule } from '../requirements/requirements.module.js';
import { ContributionsService } from './contributions.service.js';
import { OffersService } from './offers.service.js';

@ApiTags('contributions')
@Controller('requirements/:id')
class RequirementContributionsController {
  constructor(
    private readonly offers: OffersService,
    private readonly contributions: ContributionsService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 20, ttl: HOUR } })
  @Captcha()
  @Post('offers')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Offer help. No account needed',
    description: 'An offer is a message to the family. It never changes quantities.',
  })
  @ApiNoContent()
  async offer(
    @OptionalUser() user: AuthContext | null,
    @Param('id', ID) id: string,
    @Body({ schema: offerSchema }) data: OfferData,
  ): Promise<void> {
    await this.offers.create(user, id, data);
  }

  @Captcha()
  @Post('contributions')
  @ApiOperation({
    summary: 'Confirm that help has arrived',
    description:
      'Only the owner of the project can do this. Repeating a request with the same ' +
      '`idempotencyKey` returns the first result. Answers 409 `QUANTITY_EXCEEDS_REMAINING` when ' +
      'more is confirmed than is still missing.',
  })
  @ApiResult('OwnerContribution', { status: 201 })
  confirm(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: confirmContributionSchema }) data: ConfirmContributionData,
  ): Promise<OwnerContribution> {
    return this.contributions.confirm(user, id, data);
  }
}

@ApiTags('contributions')
@Controller('projects/:id')
class ProjectContributionsController {
  constructor(
    private readonly offers: OffersService,
    private readonly contributions: ContributionsService,
  ) {}

  @Get('offers')
  @ApiOperation({ summary: 'Offers that a family has received' })
  @ApiResult('OwnerOffer', { page: true })
  listOffers(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Query({ schema: pageQuerySchema }) query: PageQuery,
  ): Promise<Paginated<OwnerOffer>> {
    return this.offers.listForProject(user, id, query);
  }

  @Get('contributions')
  @ApiOperation({ summary: 'Help that a family has confirmed' })
  @ApiResult('OwnerContribution', { page: true })
  listContributions(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Query({ schema: pageQuerySchema }) query: PageQuery,
  ): Promise<Paginated<OwnerContribution>> {
    return this.contributions.list(user, id, query);
  }
}

@ApiTags('contributions')
@Controller('offers')
class OffersController {
  constructor(private readonly offers: OffersService) {}

  @Get('mine')
  @ApiOperation({ summary: 'Offers sent by the signed-in user, with what was confirmed' })
  @ApiResult('DonorOffer', { page: true })
  mine(
    @CurrentUser() user: AuthContext,
    @Query({ schema: pageQuerySchema }) query: PageQuery,
  ): Promise<Paginated<DonorOffer>> {
    return this.offers.listOwn(user, query);
  }

  @Throttle({ default: { limit: 10, ttl: HOUR } })
  @Captcha()
  @Post('bulk')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Offer help for several needs at once, also of different families',
    description: 'For companies and organizations. Needs an account with a confirmed address.',
  })
  @ApiResult('BulkOfferResult')
  createMany(
    @CurrentUser() user: AuthContext,
    @Body({ schema: bulkOfferSchema }) data: BulkOfferData,
  ): Promise<BulkOfferResult> {
    return this.offers.createMany(user, data);
  }

  @Public()
  @StartsSession()
  @Throttle({ default: { limit: 20, ttl: HOUR } })
  @Post('cancel')
  @HttpCode(204)
  @ApiOperation({ summary: 'Cancel an offer with the link from the confirmation message' })
  @ApiNoContent()
  async cancelByToken(
    @Body({ schema: cancelOfferByTokenSchema }) { token }: { token: string },
  ): Promise<void> {
    await this.offers.cancelByToken(token);
  }

  @Post(':id/cancel')
  @HttpCode(204)
  @ApiOperation({ summary: 'Cancel an offer from the donor’s account' })
  @ApiNoContent()
  async cancel(@CurrentUser() user: AuthContext, @Param('id', ID) id: string): Promise<void> {
    await this.offers.cancelOwn(user, id);
  }

  @Captcha()
  @Post(':id/respond')
  @HttpCode(200)
  @ApiOperation({ summary: 'Accept, schedule or decline an offer' })
  @ApiResult('OwnerOffer')
  respond(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: respondToOfferSchema }) response: RespondToOfferData,
  ): Promise<OwnerOffer> {
    return this.offers.respond(user, id, response);
  }
}

@ApiTags('contributions')
@Controller('contributions')
class ContributionsController {
  constructor(private readonly contributions: ContributionsService) {}

  @Captcha()
  @Post(':id/void')
  @HttpCode(200)
  @ApiOperation({ summary: 'Withdraw a confirmation that was a mistake' })
  @ApiResult('OwnerContribution')
  void(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: voidContributionSchema }) { reason }: { reason: string },
  ): Promise<OwnerContribution> {
    return this.contributions.void(user, id, reason);
  }
}

@Module({
  imports: [ProjectsModule, RequirementsModule],
  controllers: [
    RequirementContributionsController,
    ProjectContributionsController,
    OffersController,
    ContributionsController,
  ],
  providers: [OffersService, ContributionsService],
  exports: [OffersService, ContributionsService],
})
export class ContributionsModule {}
