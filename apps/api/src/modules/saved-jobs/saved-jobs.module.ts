import { Module } from '@nestjs/common';
import { SavedJobsController } from './saved-jobs.controller.js';
import { SavedJobsService } from './saved-jobs.service.js';

@Module({ controllers: [SavedJobsController], providers: [SavedJobsService] })
export class SavedJobsModule {}
