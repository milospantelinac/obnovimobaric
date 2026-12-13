import { Global, Module } from '@nestjs/common';
import { AuthCookies } from './auth-cookies.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';
import { SessionsService } from './sessions.service.js';

@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthCookies, PasswordService, SessionsService],
  exports: [AuthService, AuthCookies, PasswordService, SessionsService],
})
export class AuthModule {}
