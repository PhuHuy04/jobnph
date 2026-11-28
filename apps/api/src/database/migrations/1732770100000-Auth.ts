import type { MigrationInterface, QueryRunner } from 'typeorm';
import { AUDIT_COLUMNS_SQL } from '../../common/entities/base-audit.entity.js';

/** Bảng tài khoản, refresh token và token email (xác minh / đặt lại mật khẩu). */
export class Auth1732770100000 implements MigrationInterface {
  name = 'Auth1732770100000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE users (
        id                int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        email             citext NOT NULL,
        password_hash     text   NOT NULL,
        full_name         text   NOT NULL,
        role              text   NOT NULL CHECK (role IN ('CANDIDATE','EMPLOYER','ADMIN')),
        status            text   NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','LOCKED')),
        email_verified_at timestamptz,
        last_login_at     timestamptz,
        ${AUDIT_COLUMNS_SQL}
      )`);
    // Email duy nhất trong các tài khoản chưa xóa
    await q.query(`CREATE UNIQUE INDEX uq_users_email ON users(email) WHERE deleted_at IS NULL`);
    await q.query(`CREATE INDEX idx_users_role_status ON users(role, status)`);

    await q.query(`
      CREATE TABLE refresh_tokens (
        id             int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id        int  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash     text NOT NULL UNIQUE,
        family_id      uuid NOT NULL,
        expires_at     timestamptz NOT NULL,
        revoked_at     timestamptz,
        replaced_by_id int,
        user_agent     text,
        ip             text,
        created_at     timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX idx_refresh_user ON refresh_tokens(user_id)`);
    await q.query(`CREATE INDEX idx_refresh_family ON refresh_tokens(family_id)`);

    await q.query(`
      CREATE TABLE email_tokens (
        id         int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id    int  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type       text NOT NULL CHECK (type IN ('VERIFY','RESET')),
        token_hash text NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL,
        used_at    timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX idx_email_tokens_user ON email_tokens(user_id, type)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE email_tokens`);
    await q.query(`DROP TABLE refresh_tokens`);
    await q.query(`DROP TABLE users`);
  }
}
