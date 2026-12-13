import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { UsersModule } from '../users/users.module.js';
import { MaintenanceService } from './maintenance.service.js';

@Module({ imports: [MediaModule, UsersModule], providers: [MaintenanceService] })
export class MaintenanceModule {}
