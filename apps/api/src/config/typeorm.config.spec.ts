import { typeOrmOptions } from './typeorm.config.js';

describe('typeOrmOptions', () => {
  it('pool có giới hạn và truy vấn có hạn thời gian (mặc định)', () => {
    const o = typeOrmOptions('postgres://u:p@h/db') as { extra: Record<string, unknown>; synchronize: boolean };
    expect(o.synchronize).toBe(false);
    expect(o.extra).toMatchObject({
      max: 10,
      statement_timeout: 20_000,
      idle_in_transaction_session_timeout: 60_000,
      connectionTimeoutMillis: 10_000,
      application_name: 'jobnph-api',
    });
  });

  it('nhận giá trị từ DB_POOL_MAX / DB_STATEMENT_TIMEOUT_MS', () => {
    const o = typeOrmOptions('postgres://u:p@h/db', { poolMax: 4, statementTimeoutMs: 5000 }) as { extra: Record<string, unknown> };
    expect(o.extra).toMatchObject({ max: 4, statement_timeout: 5000 });
  });
});
