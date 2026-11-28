import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LocationsModule } from '../locations/locations.module.js';
import { AdminCompaniesController, CompaniesController } from './companies.controller.js';
import { CompaniesService } from './companies.service.js';
import { CompanyAccessService } from './company-access.service.js';
import { CompanyAddress } from './entities/company-address.entity.js';
import { CompanyMember } from './entities/company-member.entity.js';
import { Company } from './entities/company.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Company, CompanyAddress, CompanyMember]), LocationsModule],
  controllers: [CompaniesController, AdminCompaniesController],
  providers: [CompaniesService, CompanyAccessService],
  exports: [CompaniesService, CompanyAccessService],
})
export class CompaniesModule {}
