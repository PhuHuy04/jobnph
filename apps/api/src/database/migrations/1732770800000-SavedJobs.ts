import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Việc làm đã lưu + lý do khóa tài khoản. */
export class SavedJobs1732770800000 implements MigrationInterface {
  name = 'SavedJobs1732770800000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE saved_jobs (
        candidate_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        job_id       int NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        created_at   timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (candidate_id, job_id)
      )`);
    await q.query(`CREATE INDEX idx_saved_jobs_candidate ON saved_jobs(candidate_id, created_at DESC)`);
    await q.query(`ALTER TABLE users ADD COLUMN locked_reason text`);
    await q.query(
      `CREATE INDEX idx_users_name_trgm ON users USING gin (immutable_unaccent(lower(full_name)) gin_trgm_ops)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX idx_users_name_trgm`);
    await q.query(`ALTER TABLE users DROP COLUMN locked_reason`);
    await q.query(`DROP TABLE saved_jobs`);
  }
}
