import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AdministrationModule } from './administration/administration.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AuthGuard, CsrfGuard, RolesGuard } from './auth/guards.js';
import { CaptchaGuard } from './captcha/captcha.guard.js';
import { CaptchaModule } from './captcha/captcha.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { ConfigModule, ENV } from './common/config/config.module.js';
import { AppError } from './common/errors/app-error.js';
import { AllExceptionsFilter } from './common/errors/exception.filter.js';
import { rateLimits } from './common/http/rate-limit.js';
import { loggerOptions } from './common/logging/logger-options.js';
import { PrismaModule } from './common/prisma/prisma.module.js';
import { ContributionsModule } from './contributions/contributions.module.js';
import { HealthModule } from './health/health.module.js';
import { InitiativeModule } from './initiative/initiative.module.js';
import { MaintenanceModule } from './maintenance/maintenance.module.js';
import { MediaModule } from './media/media.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { ProvidersModule } from './providers/providers.module.js';
import { RemindersModule } from './reminders/reminders.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { RequirementsModule } from './requirements/requirements.module.js';
import { StatisticsModule } from './statistics/statistics.module.js';
import { UsersModule } from './users/users.module.js';
import { VisitsModule } from './visits/visits.module.js';

/** Turns the complaints of a schema into our own error, with a path for each field of the form. */
const validationPipe = new StandardSchemaValidationPipe({
  exceptionFactory: (issues) =>
    AppError.validation(
      issues.map(({ path = [], message }) => ({
        path: path.map((part) => String(typeof part === 'object' ? part.key : part)).join('.'),
        message,
      })),
    ),
});

@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRootAsync({ inject: [ENV], useFactory: loggerOptions }),
    PrismaModule,
    ScheduleModule.forRoot(),
    ThrottlerModule.forRootAsync({ inject: [ENV], useFactory: rateLimits }),

    AuthModule,
    CaptchaModule,
    NotificationsModule,
    InitiativeModule,
    CategoriesModule,
    MediaModule,
    ProjectsModule,
    RequirementsModule,
    ContributionsModule,
    OrganizationsModule,
    ProvidersModule,
    ReportsModule,
    StatisticsModule,
    VisitsModule,
    UsersModule,
    AdministrationModule,
    MaintenanceModule,
    RemindersModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_PIPE, useValue: validationPipe },
    // In this order: limit the rate, find out who it is, check the origin, check the role,
    // and ask for a solved CAPTCHA.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: CaptchaGuard },
  ],
})
export class AppModule {}
