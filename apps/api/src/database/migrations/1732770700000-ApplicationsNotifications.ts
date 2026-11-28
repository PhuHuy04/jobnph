import type { MigrationInterface, QueryRunner } from 'typeorm';
import { AUDIT_COLUMNS_SQL } from '../../common/entities/base-audit.entity.js';

/** Hồ sơ ứng tuyển, lịch sử đổi trạng thái, thông báo. */
export class ApplicationsNotifications1732770700000 implements MigrationInterface {
  name = 'ApplicationsNotifications1732770700000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE applications (
        id                   int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        job_id               int  NOT NULL REFERENCES jobs(id),
        candidate_id         int  NOT NULL REFERENCES users(id),
        cv_id                int  REFERENCES cvs(id),
        cv_file_key_snapshot text NOT NULL,
        cv_file_name         text NOT NULL,
        cv_title             text NOT NULL,
        cover_letter         text CHECK (char_length(cover_letter) <= 2000),
        status               text NOT NULL DEFAULT 'APPLIED' CHECK (status IN
                               ('APPLIED','VIEWED','SHORTLISTED','INTERVIEW','OFFERED','HIRED','REJECTED','WITHDRAWN')),
        employer_note        text CHECK (char_length(employer_note) <= 2000),
        viewed_at            timestamptz,
        ${AUDIT_COLUMNS_SQL},
        -- Mỗi ứng viên chỉ nộp 1 lần cho 1 tin — DB đảm bảo kể cả khi 2 request đến cùng lúc
        CONSTRAINT uq_applications_job_candidate UNIQUE (job_id, candidate_id)
      )`);
    await q.query(`CREATE INDEX idx_applications_job_status ON applications(job_id, status)`);
    await q.query(`CREATE INDEX idx_applications_candidate ON applications(candidate_id, created_at DESC)`);

    await q.query(`
      CREATE TABLE application_status_history (
        id             int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        application_id int  NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
        from_status    text,
        to_status      text NOT NULL,
        note           text,
        changed_by     int REFERENCES users(id),
        created_at     timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX idx_app_history_app ON application_status_history(application_id, id)`);

    await q.query(`
      CREATE TABLE notifications (
        id         int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id    int  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type       text NOT NULL,
        title      text NOT NULL,
        body       text NOT NULL,
        link       text,
        data       jsonb,
        read_at    timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX idx_notifications_user ON notifications(user_id, read_at, created_at DESC)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE notifications`);
    await q.query(`DROP TABLE application_status_history`);
    await q.query(`DROP TABLE applications`);
  }
}
