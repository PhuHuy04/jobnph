import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Hồ sơ ứng viên: 1–1 với users (user_id vừa là khóa chính vừa là khóa ngoại). */
export class CandidateProfiles1732770300000 implements MigrationInterface {
  name = 'CandidateProfiles1732770300000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE candidate_profiles (
        user_id        int PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        full_name      text NOT NULL,
        phone          text CHECK (phone ~ '^0[0-9]{9}$'),
        gender         text CHECK (gender IN ('MALE','FEMALE','OTHER')),
        dob            date,
        avatar_key     text,
        headline       text,
        province_id    int REFERENCES provinces(id),
        ward_id        int REFERENCES wards(id),
        address        text,
        years_exp      smallint CHECK (years_exp BETWEEN 0 AND 50),
        desired_salary int CHECK (desired_salary >= 0),
        open_to_work   boolean NOT NULL DEFAULT true,
        created_at  timestamptz NOT NULL DEFAULT now(),
        created_by  int,
        modified_at timestamptz DEFAULT now(),
        modified_by int,
        deleted_at  timestamptz,
        deleted_by  int
      )`);
    await q.query(`CREATE INDEX idx_candidate_profiles_province ON candidate_profiles(province_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE candidate_profiles`);
  }
}
