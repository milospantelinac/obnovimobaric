import { Body, Controller, Delete, Get, HttpCode, Param, Post, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { SessionInfo, SessionUser } from '@obnovimo/shared';
import {
  changeEmailSchema,
  type ChangePasswordInput,
  changePasswordSchema,
  forgotPasswordSchema,
  type LoginInput,
  loginSchema,
  type RegisterData,
  registerSchema,
  type ResetPasswordInput,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@obnovimo/shared/schemas';
import type { Request, Response } from 'express';
import { Captcha } from '../captcha/captcha.guard.js';
import { AppError } from '../common/errors/app-error.js';
import { type AuthContext, CurrentUser, Public } from '../common/http/decorators.js';
import { ID } from '../common/http/params.js';
import { ApiNoContent, ApiResult } from '../common/openapi/api-result.js';
import { AuthCookies } from './auth-cookies.js';
import { AuthService } from './auth.service.js';
import { StartsSession } from './guards.js';
import { SessionsService } from './sessions.service.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly cookies: AuthCookies,
  ) {}

  @Public()
  @StartsSession()
  @Throttle({ default: { limit: 20, ttl: HOUR } })
  @Captcha()
  @Post('register')
  @ApiOperation({ summary: 'Open an account and sign in' })
  @ApiResult('SessionUser', { status: 201 })
  async register(
    @Body({ schema: registerSchema }) data: RegisterData,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionUser> {
    const { user, tokens } = await this.auth.register(data, request.header('user-agent'));
    this.cookies.set(response, tokens);
    return user;
  }

  @Public()
  @StartsSession()
  @Throttle({ default: { limit: 20, ttl: 15 * MINUTE } })
  @Captcha()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign in' })
  @ApiResult('SessionUser')
  async login(
    @Body({ schema: loginSchema }) data: LoginInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionUser> {
    const { user, tokens } = await this.auth.login(data, request.header('user-agent'));
    this.cookies.set(response, tokens);
    return user;
  }

  @Public()
  @Throttle({ default: { limit: 60, ttl: 15 * MINUTE } })
  @Post('refresh')
  @HttpCode(204)
  @ApiOperation({ summary: 'Exchange the refresh token for a new one' })
  @ApiNoContent()
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const { refresh } = this.cookies.read(request);
    const tokens = refresh ? await this.sessions.rotate(refresh) : null;
    if (!tokens) {
      this.cookies.clear(response);
      throw AppError.unauthenticated('Prijava je istekla. Prijavite se ponovo.');
    }
    this.cookies.set(response, tokens);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Sign out on this device' })
  @ApiNoContent()
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const { refresh } = this.cookies.read(request);
    if (request.auth) await this.sessions.revoke(request.auth.sessionId, 'LOGOUT');
    else if (refresh) await this.sessions.revokeByRefreshToken(refresh);
    this.cookies.clear(response);
  }

  @Get('me')
  @ApiOperation({ summary: 'The signed-in user' })
  @ApiResult('SessionUser')
  me(@CurrentUser() user: AuthContext): Promise<SessionUser> {
    return this.auth.me(user);
  }

  @Public()
  @StartsSession()
  @Throttle({ default: { limit: 20, ttl: HOUR } })
  @Post('verify-email')
  @HttpCode(204)
  @ApiOperation({ summary: 'Confirm an e-mail address with the token from the message' })
  @ApiNoContent()
  async verifyEmail(
    @Body({ schema: verifyEmailSchema }) { token }: { token: string },
  ): Promise<void> {
    await this.auth.verifyEmail(token);
  }

  @Post('resend-verification')
  @HttpCode(204)
  @ApiOperation({ summary: 'Send the verification message again' })
  @ApiNoContent()
  async resendVerification(@CurrentUser() user: AuthContext): Promise<void> {
    await this.auth.resendVerification(user);
  }

  @Throttle({ default: { limit: 10, ttl: HOUR } })
  @Captcha()
  @Post('change-email')
  @HttpCode(200)
  @ApiOperation({ summary: 'Correct the e-mail address. It has to be verified again' })
  @ApiResult('SessionUser')
  changeEmail(
    @CurrentUser() user: AuthContext,
    @Body({ schema: changeEmailSchema }) { email, password }: { email: string; password: string },
  ): Promise<SessionUser> {
    return this.auth.changeEmail(user, email, password);
  }

  @Public()
  @StartsSession()
  @Throttle({ default: { limit: 5, ttl: HOUR } })
  @Captcha()
  @Post('forgot-password')
  @HttpCode(204)
  @ApiOperation({ summary: 'Request a password reset link. Answers the same for every address' })
  @ApiNoContent()
  async forgotPassword(
    @Body({ schema: forgotPasswordSchema }) { email }: { email: string },
  ): Promise<void> {
    await this.auth.forgotPassword(email);
  }

  @Public()
  @StartsSession()
  @Throttle({ default: { limit: 10, ttl: HOUR } })
  @Captcha()
  @Post('reset-password')
  @HttpCode(204)
  @ApiOperation({ summary: 'Set a new password and sign out everywhere' })
  @ApiNoContent()
  async resetPassword(
    @Body({ schema: resetPasswordSchema }) { token, password }: ResetPasswordInput,
  ): Promise<void> {
    await this.auth.resetPassword(token, password);
  }

  @Throttle({ default: { limit: 10, ttl: HOUR } })
  @Captcha()
  @Post('change-password')
  @HttpCode(204)
  @ApiOperation({ summary: 'Change the password and sign out on other devices' })
  @ApiNoContent()
  async changePassword(
    @CurrentUser() user: AuthContext,
    @Body({ schema: changePasswordSchema }) input: ChangePasswordInput,
  ): Promise<void> {
    await this.auth.changePassword(user, input);
  }

  @Get('sessions')
  @ApiOperation({ summary: 'Devices on which the user is signed in' })
  @ApiResult('SessionInfo', { list: true })
  listSessions(@CurrentUser() user: AuthContext): Promise<SessionInfo[]> {
    return this.sessions.list(user.userId, user.sessionId);
  }

  @Delete('sessions')
  @HttpCode(204)
  @ApiOperation({ summary: 'Sign out on all other devices' })
  @ApiNoContent()
  revokeOtherSessions(@CurrentUser() user: AuthContext): Promise<void> {
    return this.sessions.revokeOthers(user.userId, user.sessionId);
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Sign out on another device' })
  @ApiNoContent()
  async revokeSession(
    @CurrentUser() user: AuthContext,
    @Param('id', ID) id: string,
  ): Promise<void> {
    const own = await this.sessions.list(user.userId, user.sessionId);
    if (!own.some((session) => session.id === id)) throw AppError.notFound();
    await this.sessions.revoke(id, 'REVOKED_BY_USER');
  }
}
