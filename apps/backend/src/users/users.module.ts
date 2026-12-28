import { Body, Controller, Delete, Get, Header, HttpCode, Module, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { PersonalDataExport, SessionUser, UserProfile } from '@obnovimo/shared';
import {
  remindersSchema,
  requestDeletionSchema,
  updateProfileSchema,
  type z,
} from '@obnovimo/shared/schemas';
import { Captcha } from '../captcha/captcha.guard.js';
import { type AuthContext, CurrentUser } from '../common/http/decorators.js';
import { HOUR } from '../common/http/rate-limit.js';
import { ApiResult } from '../common/openapi/api-result.js';
import { MediaModule } from '../media/media.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { AccountErasureService } from './account-erasure.service.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@Controller('users/me')
class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Private account details and the history of consents' })
  @ApiResult('UserProfile')
  get(@CurrentUser() user: AuthContext): Promise<UserProfile> {
    return this.users.getProfile(user);
  }

  @Captcha()
  @Put()
  @ApiOperation({
    summary: 'Change private account details',
    description: 'Doesn’t change what is shown publicly; that is part of each project.',
  })
  @ApiResult('UserProfile')
  update(
    @CurrentUser() user: AuthContext,
    @Body({ schema: updateProfileSchema }) data: z.output<typeof updateProfileSchema>,
  ): Promise<UserProfile> {
    return this.users.updateProfile(user, data);
  }

  @Put('reminders')
  @ApiOperation({
    summary: 'Switch reminders on or off',
    description: 'Messages about the account, offers and the review of a project are always sent.',
  })
  @ApiResult('UserProfile')
  setReminders(
    @CurrentUser() user: AuthContext,
    @Body({ schema: remindersSchema }) { enabled }: { enabled: boolean },
  ): Promise<UserProfile> {
    return this.users.setReminders(user, enabled);
  }

  @Throttle({ default: { limit: 10, ttl: HOUR } })
  @Get('export')
  @Header('Content-Disposition', 'attachment; filename="moji-podaci.json"')
  @ApiOperation({ summary: 'Everything that is stored about the signed-in user' })
  @ApiResult('PersonalDataExport')
  export(@CurrentUser() user: AuthContext): Promise<PersonalDataExport> {
    return this.users.exportData(user);
  }

  @Throttle({ default: { limit: 10, ttl: HOUR } })
  @Captcha()
  @Post('deletion')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Request deletion of the account',
    description: 'Public content disappears at once, the data after a waiting period.',
  })
  @ApiResult('SessionUser')
  requestDeletion(
    @CurrentUser() user: AuthContext,
    @Body({ schema: requestDeletionSchema }) { password }: { password: string },
  ): Promise<SessionUser> {
    return this.users.requestDeletion(user, password);
  }

  @Delete('deletion')
  @ApiOperation({ summary: 'Cancel the request before the waiting period is over' })
  @ApiResult('SessionUser')
  cancelDeletion(@CurrentUser() user: AuthContext): Promise<SessionUser> {
    return this.users.cancelDeletion(user);
  }
}

@Module({
  imports: [MediaModule, ProjectsModule],
  controllers: [UsersController],
  providers: [UsersService, AccountErasureService],
  exports: [AccountErasureService],
})
export class UsersModule {}
