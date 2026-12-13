import { Module } from '@nestjs/common';
import { InitiativeModule } from '../initiative/initiative.module.js';
import { MediaModule } from '../media/media.module.js';
import { OpenOffersService } from './open-offers.service.js';
import { ProjectAccessService } from './project-access.service.js';
import { ProjectContactService } from './project-contact.service.js';
import { ProjectDirectoryService } from './project-directory.service.js';
import { ProjectImagesService } from './project-images.service.js';
import { ProjectUpdatesService } from './project-updates.service.js';
import { ProjectImagesController, ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';

@Module({
  imports: [InitiativeModule, MediaModule],
  controllers: [ProjectImagesController, ProjectsController],
  providers: [
    OpenOffersService,
    ProjectAccessService,
    ProjectContactService,
    ProjectDirectoryService,
    ProjectImagesService,
    ProjectUpdatesService,
    ProjectsService,
  ],
  exports: [OpenOffersService, ProjectAccessService, ProjectContactService, ProjectImagesService],
})
export class ProjectsModule {}
