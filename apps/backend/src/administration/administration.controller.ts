import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AdminCategory,
  AdminOrganization,
  AdminOverview,
  AdminProject,
  AdminProjectRow,
  AdminProvider,
  AdminReport,
  AdminStatistics,
  AdminUserRow,
  AdminVerification,
  AdminWaitingOffers,
  AuditLogEntry,
  Paginated,
} from '@obnovimo/shared';
import {
  type AdminOrganizationQuery,
  adminOrganizationQuerySchema,
  type AdminProviderQuery,
  adminProviderQuerySchema,
  type AdminProjectQuery,
  adminProjectQuerySchema,
  type AdminReportQuery,
  adminReportQuerySchema,
  type AdminUserQuery,
  adminUserQuerySchema,
  type AuditLogQuery,
  auditLogQuerySchema,
  type CategoryData,
  categorySchema,
  type DamageVerificationData,
  damageVerificationSchema,
  type HideContentInput,
  hideContentSchema,
  type ModerateProjectData,
  moderateProjectSchema,
  type ModerateUserInput,
  moderateUserSchema,
  type PageQuery,
  pageQuerySchema,
  type RedactProjectData,
  redactProjectSchema,
  type RedactRequirementData,
  redactRequirementSchema,
  removeContactSchema,
  type ReviewOrganizationInput,
  reviewOrganizationSchema,
  type UpdateReportInput,
  updateReportSchema,
  type UrgencyDecisionInput,
  urgencyDecisionSchema,
} from '@obnovimo/shared/schemas';
import { Captcha } from '../captcha/captcha.guard.js';
import { CategoriesService } from '../categories/categories.service.js';
import { type AuthContext, CurrentUser, Roles } from '../common/http/decorators.js';
import { ID } from '../common/http/params.js';
import { ApiNoContent, ApiResult } from '../common/openapi/api-result.js';
import { AdminProjectsService } from './admin-projects.service.js';
import { AdministrationService } from './administration.service.js';
import { AuditService } from './audit.service.js';
import { ProjectModerationService } from './project-moderation.service.js';

/** Everything that administrators do with projects. The role is required for the whole class. */
@ApiTags('admin')
@Roles('ADMIN')
@Controller('admin')
export class ModerationController {
  constructor(
    private readonly projects: AdminProjectsService,
    private readonly moderation: ProjectModerationService,
  ) {}

  @Get('projects')
  @ApiOperation({ summary: 'All projects, with filters for the moderation queues' })
  @ApiResult('AdminProjectRow', { page: true })
  listProjects(
    @Query({ schema: adminProjectQuerySchema }) query: AdminProjectQuery,
  ): Promise<Paginated<AdminProjectRow>> {
    return this.projects.list(query);
  }

  @Get('projects/:id')
  @ApiOperation({ summary: 'One project with its moderation history' })
  @ApiResult('AdminProject')
  getProject(@Param('id', ID) id: string): Promise<AdminProject> {
    return this.projects.get(id);
  }

  @Captcha()
  @Post('projects/:id/moderate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve, return for changes, reject, suspend or restore' })
  @ApiResult('AdminProject')
  async moderate(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: moderateProjectSchema }) input: ModerateProjectData,
  ): Promise<AdminProject> {
    await this.moderation.moderate(user, id, input);
    return this.projects.get(id);
  }

  @Post('projects/:id/reviewed')
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirm that changes made after the review are fine' })
  @ApiResult('AdminProject')
  async markReviewed(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
  ): Promise<AdminProject> {
    await this.moderation.markReviewed(user, id);
    return this.projects.get(id);
  }

  @Captcha()
  @Put('projects/:id/redaction')
  @ApiOperation({ summary: 'Remove private information from public text' })
  @ApiResult('AdminProject')
  async redact(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: redactProjectSchema }) data: RedactProjectData,
  ): Promise<AdminProject> {
    await this.moderation.redact(user, id, data);
    return this.projects.get(id);
  }

  @Captcha()
  @Post('projects/:id/remove-contact')
  @HttpCode(200)
  @ApiOperation({ summary: 'Take down the public phone number' })
  @ApiResult('AdminProject')
  async removeContact(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: removeContactSchema }) { reason }: { reason: string },
  ): Promise<AdminProject> {
    await this.moderation.removeContact(user, id, reason);
    return this.projects.get(id);
  }

  @Captcha()
  @Put('projects/:id/damage-verification')
  @ApiOperation({
    summary: 'Record that somebody competent verified the damage',
    description: 'The source is shown publicly. The platform itself never verifies anything.',
  })
  @ApiResult('AdminProject')
  async verifyDamage(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: damageVerificationSchema }) data: DamageVerificationData,
  ): Promise<AdminProject> {
    await this.moderation.setDamageVerification(user, id, data);
    return this.projects.get(id);
  }

  @Captcha()
  @Put('requirements/:id/redaction')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove private information from the text of a need' })
  @ApiNoContent()
  async redactRequirement(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: redactRequirementSchema }) data: RedactRequirementData,
  ): Promise<void> {
    await this.moderation.redactRequirement(user, id, data);
  }

  @Captcha()
  @Post('requirements/:id/urgency')
  @HttpCode(204)
  @ApiOperation({ summary: 'Approve or decline the label "urgent"' })
  @ApiNoContent()
  async decideUrgency(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: urgencyDecisionSchema }) decision: UrgencyDecisionInput,
  ): Promise<void> {
    await this.moderation.decideUrgency(user, id, decision);
  }

  @Captcha()
  @Post('images/:id/visibility')
  @HttpCode(204)
  @ApiOperation({ summary: 'Hide a photograph or show it again' })
  @ApiNoContent()
  async setImageVisibility(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: hideContentSchema }) input: HideContentInput,
  ): Promise<void> {
    await this.moderation.setImageVisibility(user, id, input);
  }

  @Captcha()
  @Post('updates/:id/visibility')
  @HttpCode(204)
  @ApiOperation({ summary: 'Hide a timeline entry or show it again' })
  @ApiNoContent()
  async setUpdateVisibility(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: hideContentSchema }) input: HideContentInput,
  ): Promise<void> {
    await this.moderation.setUpdateVisibility(user, id, input);
  }

  @Get('verifications')
  @ApiOperation({ summary: 'Records of verified damage' })
  @ApiResult('AdminVerification', { page: true })
  listVerifications(
    @Query({ schema: pageQuerySchema }) query: PageQuery,
  ): Promise<Paginated<AdminVerification>> {
    return this.projects.listVerifications(query);
  }
}

@ApiTags('admin')
@Roles('ADMIN')
@Controller('admin')
export class AdministrationController {
  constructor(
    private readonly administration: AdministrationService,
    private readonly categories: CategoriesService,
    private readonly audit: AuditService,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: 'How much is waiting in each queue' })
  @ApiResult('AdminOverview')
  overview(): Promise<AdminOverview> {
    return this.administration.overview();
  }

  @Get('statistics')
  @ApiOperation({ summary: 'Figures for administrators' })
  @ApiResult('AdminStatistics')
  statistics(): Promise<AdminStatistics> {
    return this.administration.getStatistics();
  }

  @Get('waiting-offers')
  @ApiOperation({ summary: 'Families that haven’t answered an offer for some days' })
  @ApiResult('AdminWaitingOffers', { list: true })
  listWaitingOffers(): Promise<AdminWaitingOffers[]> {
    return this.administration.listWaitingOffers();
  }

  @Get('users')
  @ApiOperation({ summary: 'Accounts' })
  @ApiResult('AdminUserRow', { page: true })
  listUsers(
    @Query({ schema: adminUserQuerySchema }) query: AdminUserQuery,
  ): Promise<Paginated<AdminUserRow>> {
    return this.administration.listUsers(query);
  }

  @Captcha()
  @Post('users/:id/moderate')
  @HttpCode(204)
  @ApiOperation({ summary: 'Suspend or reactivate an account' })
  @ApiNoContent()
  async moderateUser(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: moderateUserSchema }) input: ModerateUserInput,
  ): Promise<void> {
    await this.administration.moderateUser(user, id, input);
  }

  @Get('organizations')
  @ApiOperation({ summary: 'Profiles of organizations, those waiting for a review first' })
  @ApiResult('AdminOrganization', { page: true })
  listOrganizations(
    @Query({ schema: adminOrganizationQuerySchema }) query: AdminOrganizationQuery,
  ): Promise<Paginated<AdminOrganization>> {
    return this.administration.listOrganizations(query);
  }

  @Captcha()
  @Post('organizations/:id/review')
  @HttpCode(204)
  @ApiOperation({ summary: 'Publish or hide a profile' })
  @ApiNoContent()
  async reviewOrganization(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: reviewOrganizationSchema }) input: ReviewOrganizationInput,
  ): Promise<void> {
    await this.administration.reviewOrganization(user, id, input);
  }

  @Get('providers')
  @ApiOperation({ summary: 'Offers of help for the public list, those waiting for a review first' })
  @ApiResult('AdminProvider', { page: true })
  listProviders(
    @Query({ schema: adminProviderQuerySchema }) query: AdminProviderQuery,
  ): Promise<Paginated<AdminProvider>> {
    return this.administration.listProviders(query);
  }

  @Captcha()
  @Post('providers/:id/review')
  @HttpCode(204)
  @ApiOperation({ summary: 'Put an offer on the public list, or take it off' })
  @ApiNoContent()
  async reviewProvider(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: reviewOrganizationSchema }) input: ReviewOrganizationInput,
  ): Promise<void> {
    await this.administration.reviewProvider(user, id, input);
  }

  @Get('categories')
  @ApiOperation({ summary: 'All categories, including hidden ones' })
  @ApiResult('AdminCategory', { list: true })
  listCategories(): Promise<AdminCategory[]> {
    return this.categories.listAll();
  }

  @Captcha()
  @Post('categories')
  @HttpCode(204)
  @ApiOperation({ summary: 'Add a category' })
  @ApiNoContent()
  async createCategory(
    @CurrentUser() user: AuthContext,
    @Body({ schema: categorySchema }) data: CategoryData,
  ): Promise<void> {
    await this.administration.createCategory(user, data);
  }

  @Captcha()
  @Put('categories/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Rename, reorder or hide a category' })
  @ApiNoContent()
  async updateCategory(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: categorySchema }) data: CategoryData,
  ): Promise<void> {
    await this.administration.updateCategory(user, id, data);
  }

  @Get('reports')
  @ApiOperation({ summary: 'Reports from visitors, new ones first' })
  @ApiResult('AdminReport', { page: true })
  listReports(
    @Query({ schema: adminReportQuerySchema }) query: AdminReportQuery,
  ): Promise<Paginated<AdminReport>> {
    return this.administration.listReports(query);
  }

  @Captcha()
  @Patch('reports/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Record what was done about a report' })
  @ApiNoContent()
  async updateReport(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
    @Body({ schema: updateReportSchema }) input: UpdateReportInput,
  ): Promise<void> {
    await this.administration.updateReport(user, id, input);
  }

  @Post('notifications/retry')
  @HttpCode(204)
  @ApiOperation({ summary: 'Try to send failed e-mails again' })
  @ApiNoContent()
  async retryNotifications(@CurrentUser() user: AuthContext): Promise<void> {
    await this.administration.retryFailedNotifications(user);
  }

  @Get('audit-log')
  @ApiOperation({ summary: 'Append-only record of administrative actions' })
  @ApiResult('AuditLogEntry', { page: true })
  auditLog(
    @Query({ schema: auditLogQuerySchema }) query: AuditLogQuery,
  ): Promise<Paginated<AuditLogEntry>> {
    return this.audit.list(query);
  }
}
