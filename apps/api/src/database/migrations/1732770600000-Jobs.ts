import type { MigrationInterface, QueryRunner } from 'typeorm';
import { AUDIT_COLUMNS_SQL } from '../../common/entities/base-audit.entity.js';

/**
 * Tin tuyển dụng + nơi làm việc + kỹ năng.
 * search_vector: cột SINH TỰ ĐỘNG từ tiêu đề (trọng số A) và mô tả đã bỏ thẻ HTML (trọng số B),
 * đều đã bỏ dấu → tìm "ke toan" ra "Kế toán". Có GIN index nên tìm nhanh trên hàng triệu dòng.
 */
export class Jobs1732770600000 implements MigrationInterface {
  name = 'Jobs1732770600000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE jobs (
        id                int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        company_id        int  NOT NULL REFERENCES companies(id),
        category_id       int  NOT NULL REFERENCES categories(id),
        title             text NOT NULL CHECK (char_length(title) BETWEEN 10 AND 150),
        slug              text NOT NULL,
        description       text NOT NULL,
        requirement       text NOT NULL DEFAULT '',
        benefit           text NOT NULL DEFAULT '',
        level             text NOT NULL CHECK (level IN ('INTERN','FRESHER','JUNIOR','MIDDLE','SENIOR','LEADER','MANAGER')),
        experience_min    smallint NOT NULL DEFAULT 0 CHECK (experience_min BETWEEN 0 AND 20),
        quantity          smallint NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 999),
        salary_min        int CHECK (salary_min >= 0),
        salary_max        int CHECK (salary_max >= 0),
        salary_negotiable boolean NOT NULL DEFAULT false,
        work_type         text NOT NULL CHECK (work_type IN ('FULL_TIME','PART_TIME','REMOTE','HYBRID','FREELANCE')),
        qualification     text,
        working_time      text,
        due_date          date,
        status            text NOT NULL DEFAULT 'DRAFT'
                          CHECK (status IN ('DRAFT','PENDING','PUBLISHED','REJECTED','CLOSED','EXPIRED')),
        reject_reason     text,
        published_at      timestamptz,
        view_count        int NOT NULL DEFAULT 0,
        search_vector     tsvector GENERATED ALWAYS AS (
          setweight(to_tsvector('simple'::regconfig, immutable_unaccent(coalesce(title, ''))), 'A') ||
          setweight(to_tsvector('simple'::regconfig,
            immutable_unaccent(coalesce(regexp_replace(description, '<[^>]+>', ' ', 'g'), ''))), 'B')
        ) STORED,
        ${AUDIT_COLUMNS_SQL},
        -- Có lương cụ thể thì min ≤ max; nếu không thì phải tick "thỏa thuận"
        CONSTRAINT chk_jobs_salary CHECK (
          salary_negotiable OR (salary_min IS NOT NULL AND salary_max IS NOT NULL AND salary_min <= salary_max)
        )
      )`);
    await q.query(`CREATE UNIQUE INDEX uq_jobs_slug ON jobs(slug)`);
    await q.query(`CREATE INDEX idx_jobs_search ON jobs USING gin (search_vector)`);
    await q.query(`CREATE INDEX idx_jobs_title_trgm ON jobs USING gin (immutable_unaccent(lower(title)) gin_trgm_ops)`);
    await q.query(`CREATE INDEX idx_jobs_status_due ON jobs(status, due_date) WHERE deleted_at IS NULL`);
    await q.query(`CREATE INDEX idx_jobs_category ON jobs(category_id)`);
    await q.query(`CREATE INDEX idx_jobs_company_status ON jobs(company_id, status)`);
    await q.query(`CREATE INDEX idx_jobs_salary_max ON jobs(salary_max)`);
    await q.query(`CREATE INDEX idx_jobs_published_at ON jobs(published_at DESC)`);

    await q.query(`
      CREATE TABLE job_locations (
        id          int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        job_id      int  NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        province_id int  NOT NULL REFERENCES provinces(id),
        ward_id     int  REFERENCES wards(id),
        address     text NOT NULL
      )`);
    await q.query(`CREATE INDEX idx_job_locations_job ON job_locations(job_id)`);
    await q.query(`CREATE INDEX idx_job_locations_province ON job_locations(province_id, job_id)`);

    await q.query(`
      CREATE TABLE job_skills (
        job_id   int NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        skill_id int NOT NULL REFERENCES skills(id),
        PRIMARY KEY (job_id, skill_id)
      )`);
    await q.query(`CREATE INDEX idx_job_skills_skill ON job_skills(skill_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE job_skills`);
    await q.query(`DROP TABLE job_locations`);
    await q.query(`DROP TABLE jobs`);
  }
}
