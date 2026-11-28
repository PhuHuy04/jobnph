import './pg-types.js';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { migrations } from '../database/migrations/index.js';

/** Cấu hình TypeORM: KHÔNG bao giờ synchronize — mọi thay đổi schema đi qua migration. */
export function typeOrmOptions(databaseUrl: string): TypeOrmModuleOptions {
  return {
    type: 'postgres',
    url: databaseUrl,
    autoLoadEntities: true,
    synchronize: false,
    migrations,
    migrationsRun: false,
    logging: ['error'],
  };
}
