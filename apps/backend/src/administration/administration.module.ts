import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { StatisticsModule } from '../statistics/statistics.module.js';
import { AdminProjectsService } from './admin-projects.service.js';
import { AdministrationController, ModerationController } from './administration.controller.js';
import { AdministrationService } from './administration.service.js';
import { AuditService } from './audit.service.js';
import { ProjectModerationService } from './project-moderation.service.js';

@Module({
  imports: [CategoriesModule, ProjectsModule, StatisticsModule],
  controllers: [ModerationController, AdministrationController],
  providers: [AdminProjectsService, AdministrationService, AuditService, ProjectModerationService],
})
export class AdministrationModule {}
