import type { MigrationInterface, QueryRunner } from 'typeorm';
import { AUDIT_COLUMNS_SQL } from '../../common/entities/base-audit.entity.js';

/** Ngành nghề (cây 2 cấp) và kỹ năng. */
export class CategoriesSkills1732770200000 implements MigrationInterface {
  name = 'CategoriesSkills1732770200000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE categories (
        id         int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        name       text NOT NULL,
        slug       text NOT NULL,
        parent_id  int REFERENCES categories(id),
        sort_order int  NOT NULL DEFAULT 0,
        ${AUDIT_COLUMNS_SQL}
      )`);
    await q.query(`CREATE UNIQUE INDEX uq_categories_slug ON categories(slug) WHERE deleted_at IS NULL`);
    await q.query(`CREATE INDEX idx_categories_parent ON categories(parent_id)`);

    await q.query(`
      CREATE TABLE skills (
        id   int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        name citext NOT NULL,
        slug text   NOT NULL,
        ${AUDIT_COLUMNS_SQL}
      )`);
    await q.query(`CREATE UNIQUE INDEX uq_skills_name ON skills(name) WHERE deleted_at IS NULL`);
    await q.query(`CREATE UNIQUE INDEX uq_skills_slug ON skills(slug) WHERE deleted_at IS NULL`);
    // Tìm kỹ năng gần đúng, không dấu
    await q.query(
      `CREATE INDEX idx_skills_name_trgm ON skills USING gin (immutable_unaccent(lower(name::text)) gin_trgm_ops)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE skills`);
    await q.query(`DROP TABLE categories`);
  }
}
