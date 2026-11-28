import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompaniesModule } from '../companies/companies.module.js';
import { CvsModule } from '../cvs/cvs.module.js';
import { JobsModule } from '../jobs/jobs.module.js';
import { CandidateApplicationsController, EmployerApplicationsController } from './applications.controller.js';
import { ApplicationsService } from './applications.service.js';
import { ApplicationStatusHistory } from './entities/application-status-history.entity.js';
import { Application } from './entities/application.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Application, ApplicationStatusHistory]), JobsModule, CvsModule, CompaniesModule],
  controllers: [CandidateApplicationsController, EmployerApplicationsController],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
