import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompaniesModule } from '../companies/companies.module.js';
import { FollowsModule } from '../follows/follows.module.js';
import { JobsModule } from '../jobs/jobs.module.js';
import { Notification } from './entities/notification.entity.js';
import { NotificationHooksService } from './notification-hooks.service.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Notification]), CompaniesModule, JobsModule, FollowsModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationHooksService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
