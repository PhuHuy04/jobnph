import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottleModule } from './common/throttle/throttle.module.js';
import { envValidationSchema } from './config/env.validation.js';
import { typeOrmOptions } from './config/typeorm.config.js';
import { AccountModule } from './modules/account/account.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { ApplicationsModule } from './modules/applications/applications.module.js';
import { StatsModule } from './modules/stats/stats.module.js';
import { FollowsModule } from './modules/follows/follows.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';
import { InterviewsModule } from './modules/interviews/interviews.module.js';
import { RealtimeModule } from './modules/realtime/realtime.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CandidatesModule } from './modules/candidates/candidates.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { CompaniesModule } from './modules/companies/companies.module.js';
import { CvsModule } from './modules/cvs/cvs.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { JobsModule } from './modules/jobs/jobs.module.js';
import { LocationsModule } from './modules/locations/locations.module.js';
import { MailModule } from './modules/mail/mail.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { SavedJobsModule } from './modules/saved-jobs/saved-jobs.module.js';
import { SkillsModule } from './modules/skills/skills.module.js';
import { StorageModule } from './modules/storage/storage.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
      ignoreEnvFile: process.env.NODE_ENV === 'test', // test dùng biến từ vitest config, không đọc .env
    }),
    ThrottleModule,
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        typeOrmOptions(config.getOrThrow('DATABASE_URL'), {
          poolMax: config.get<number>('DB_POOL_MAX'),
          statementTimeoutMs: config.get<number>('DB_STATEMENT_TIMEOUT_MS'),
        }),
    }),
    ScheduleModule.forRoot(),
    MailModule,
    StorageModule,
    UsersModule,
    RealtimeModule,
    AuthModule,
    HealthModule,
    LocationsModule,
    CandidatesModule,
    CategoriesModule,
    CvsModule,
    CompaniesModule,
    JobsModule,
    NotificationsModule,
    ApplicationsModule,
    InterviewsModule,
    ReviewsModule,
    FollowsModule,
    StatsModule,
    SavedJobsModule,
    SkillsModule,
    AdminModule,
    AccountModule,
  ],
})
export class AppModule {}
