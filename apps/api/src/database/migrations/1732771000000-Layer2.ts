import type { MigrationInterface, QueryRunner } from 'typeorm';
import { AUDIT_COLUMNS_SQL } from '../../common/entities/base-audit.entity.js';

/** Lớp 2: lịch phỏng vấn, đánh giá công ty, theo dõi công ty. */
export class Layer21732771000000 implements MigrationInterface {
  name = 'Layer21732771000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE interviews (
        id               int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        application_id   int NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
        scheduled_at     timestamptz NOT NULL,
        duration_minutes int NOT NULL DEFAULT 60 CHECK (duration_minutes BETWEEN 15 AND 480),
        mode             text NOT NULL CHECK (mode IN ('ONSITE','ONLINE')),
        location_or_link text NOT NULL CHECK (char_length(location_or_link) BETWEEN 5 AND 500),
        note             text CHECK (char_length(note) <= 1000),
        status           text NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED','CANCELLED')),
        cancel_reason    text CHECK (char_length(cancel_reason) <= 500),
        ${AUDIT_COLUMNS_SQL},
        CONSTRAINT chk_interview_cancel CHECK ((status = 'CANCELLED') = (cancel_reason IS NOT NULL))
      )`);
    await q.query(`CREATE INDEX idx_interviews_application ON interviews(application_id)`);
    await q.query(`CREATE INDEX idx_interviews_scheduled ON interviews(scheduled_at)`);

    await q.query(`
      CREATE TABLE company_reviews (
        id            int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        company_id    int NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        candidate_id  int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        rating        smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
        title         text NOT NULL CHECK (char_length(title) BETWEEN 5 AND 120),
        pros          text NOT NULL CHECK (char_length(pros) BETWEEN 10 AND 2000),
        cons          text NOT NULL CHECK (char_length(cons) BETWEEN 10 AND 2000),
        is_anonymous  boolean NOT NULL DEFAULT false,
        is_hidden     boolean NOT NULL DEFAULT false,
        hidden_reason text CHECK (char_length(hidden_reason) <= 500),
        ${AUDIT_COLUMNS_SQL}
      )`);
    // Mỗi ứng viên 1 đánh giá / công ty (bỏ qua bản đã xóa mềm để viết lại được sau khi xóa)
    await q.query(
      `CREATE UNIQUE INDEX uq_company_reviews_author ON company_reviews(company_id, candidate_id) WHERE deleted_at IS NULL`,
    );
    await q.query(`CREATE INDEX idx_company_reviews_company ON company_reviews(company_id, created_at DESC)`);

    await q.query(`
      CREATE TABLE company_follows (
        candidate_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        company_id   int NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        created_at   timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (candidate_id, company_id)
      )`);
    await q.query(`CREATE INDEX idx_company_follows_company ON company_follows(company_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE company_follows`);
    await q.query(`DROP TABLE company_reviews`);
    await q.query(`DROP TABLE interviews`);
  }
}
