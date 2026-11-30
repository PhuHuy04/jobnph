import './pg-types.js';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { migrations } from '../database/migrations/index.js';

export type PoolOptions = { poolMax?: number; statementTimeoutMs?: number };

/**
 * Cấu hình TypeORM cho API: KHÔNG bao giờ synchronize — mọi thay đổi schema đi qua migration.
 * Pool kết nối có giới hạn và mọi truy vấn có hạn thời gian, để một truy vấn treo hay một đợt request
 * dồn dập không chiếm hết kết nối của Postgres (mặc định max_connections = 100):
 *   - poolMax (DB_POOL_MAX, mặc định 10): lúc deploy có 2 container API chạy song song → tối đa 20.
 *   - statement_timeout (DB_STATEMENT_TIMEOUT_MS, mặc định 20 s): truy vấn chạy lâu hơn bị Postgres hủy.
 *   - idle_in_transaction_session_timeout 60 s: transaction bị bỏ dở không giữ khóa mãi.
 *   - connectionTimeoutMillis 10 s: hết kết nối trong pool → báo lỗi thay vì chờ vô hạn.
 * Lệnh migration/seed dùng DataSource riêng (data-source.ts), không bị giới hạn thời gian này.
 */
export function typeOrmOptions(databaseUrl: string, pool: PoolOptions = {}): TypeOrmModuleOptions {
  return {
    type: 'postgres',
    url: databaseUrl,
    autoLoadEntities: true,
    synchronize: false,
    migrations,
    migrationsRun: false,
    logging: ['error'],
    extra: {
      max: pool.poolMax ?? 10,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
      statement_timeout: pool.statementTimeoutMs ?? 20_000,
      idle_in_transaction_session_timeout: 60_000,
      application_name: 'jobnph-api',
    },
  };
}
