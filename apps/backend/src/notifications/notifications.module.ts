import { Global, Module } from '@nestjs/common';
import { ENV } from '../common/config/config.module.js';
import { InitiativeModule } from '../initiative/initiative.module.js';
import { createMailTransport, MAIL_TRANSPORT } from './mail-transport.js';
import { NotificationsService } from './notifications.service.js';

@Global()
@Module({
  imports: [InitiativeModule],
  providers: [
    NotificationsService,
    { provide: MAIL_TRANSPORT, useFactory: createMailTransport, inject: [ENV] },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
