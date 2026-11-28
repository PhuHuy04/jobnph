import type { MigrationInterface, QueryRunner } from 'typeorm';
import { AUDIT_COLUMNS_SQL } from '../../common/entities/base-audit.entity.js';

/** CV của ứng viên (upload PDF; Lớp 2 thêm CV tạo online dùng builder_data). */
export class Cvs1732770400000 implements MigrationInterface {
  name = 'Cvs1732770400000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE cvs (
        id           int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        candidate_id int  NOT NULL REFERENCES users(id),
        title        text NOT NULL,
        type         text NOT NULL DEFAULT 'UPLOAD' CHECK (type IN ('UPLOAD','BUILDER')),
        file_key     text,
        file_name    text,
        file_size    int,
        builder_data jsonb,
        template     text,
        is_default   boolean NOT NULL DEFAULT false,
        ${AUDIT_COLUMNS_SQL}
      )`);
    await q.query(`CREATE INDEX idx_cvs_candidate ON cvs(candidate_id) WHERE deleted_at IS NULL`);
    // Mỗi ứng viên có tối đa 1 CV mặc định (trong số CV chưa xóa) — DB tự đảm bảo
    await q.query(
      `CREATE UNIQUE INDEX uq_cvs_one_default ON cvs(candidate_id) WHERE is_default AND deleted_at IS NULL`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE cvs`);
  }
}
