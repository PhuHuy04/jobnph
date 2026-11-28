import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationsModule } from '../applications/applications.module.js';
import { Interview } from './entities/interview.entity.js';
import { CandidateInterviewsController, EmployerInterviewsController } from './interviews.controller.js';
import { InterviewsService } from './interviews.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Interview]), ApplicationsModule],
  controllers: [EmployerInterviewsController, CandidateInterviewsController],
  providers: [InterviewsService],
})
export class InterviewsModule {}
