import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration đầu tiên:
 * - Bật extension: citext (email không phân biệt hoa thường), unaccent (bỏ dấu tiếng Việt),
 *   pg_trgm (tìm gần đúng theo trigram).
 * - Hàm immutable_unaccent: unaccent() mặc định là STABLE nên không dùng được trong index /
 *   cột GENERATED. Bọc lại thành IMMUTABLE (an toàn vì từ điển unaccent không đổi lúc chạy).
 * - Bảng tỉnh/thành và phường/xã (34 tỉnh sau sáp nhập 2025) — dữ liệu lấy từ bộ dữ liệu mẫu của khóa học.
 */
export class InitExtensionsAndLocations1732770000000 implements MigrationInterface {
  name = 'InitExtensionsAndLocations1732770000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE EXTENSION IF NOT EXISTS citext`);
    await q.query(`CREATE EXTENSION IF NOT EXISTS unaccent`);
    await q.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
    await q.query(`
      CREATE OR REPLACE FUNCTION immutable_unaccent(text) RETURNS text
      LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
      AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$`);

    await q.query(`
      CREATE TABLE provinces (
        id   int PRIMARY KEY,
        name text NOT NULL
      )`);
    await q.query(`
      CREATE TABLE wards (
        id          int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        province_id int  NOT NULL REFERENCES provinces(id),
        name        text NOT NULL
      )`);
    await q.query(`CREATE INDEX idx_wards_province ON wards(province_id)`);

    const sql = readFileSync(join(import.meta.dirname, '../data/provinces_wards.sql'), 'utf8');
    await q.query(sql);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE wards`);
    await q.query(`DROP TABLE provinces`);
    await q.query(`DROP FUNCTION IF EXISTS immutable_unaccent(text)`);
  }
}
