import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompaniesModule } from '../companies/companies.module.js';
import { LocationsModule } from '../locations/locations.module.js';
import { SkillsModule } from '../skills/skills.module.js';
import { JobLocation } from './entities/job-location.entity.js';
import { Job } from './entities/job.entity.js';
import { AdminJobsController, EmployerJobsController, JobsController } from './jobs.controller.js';
import { JobsCron } from './jobs.cron.js';
import { JobsSearchService } from './jobs-search.service.js';
import { JobsService } from './jobs.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Job, JobLocation]), CompaniesModule, LocationsModule, SkillsModule],
  controllers: [JobsController, EmployerJobsController, AdminJobsController],
  providers: [JobsService, JobsSearchService, JobsCron],
  exports: [JobsService],
})
export class JobsModule {}
