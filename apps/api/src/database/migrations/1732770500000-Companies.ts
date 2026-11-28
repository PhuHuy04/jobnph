import type { MigrationInterface, QueryRunner } from 'typeorm';
import { AUDIT_COLUMNS_SQL } from '../../common/entities/base-audit.entity.js';

/** Công ty, địa chỉ chi nhánh, thành viên (NTD thuộc công ty). */
export class Companies1732770500000 implements MigrationInterface {
  name = 'Companies1732770500000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE companies (
        id            int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        tax_code      text NOT NULL CHECK (tax_code ~ '^[0-9]{10}([0-9]{3})?$'),
        name          text NOT NULL,
        slug          text NOT NULL,
        logo_key      text,
        cover_key     text,
        size          text CHECK (size IN ('1-9','10-49','50-199','200-499','500-999','1000+')),
        website       text,
        email         text,
        phone         text,
        description   text NOT NULL DEFAULT '',
        verify_status text NOT NULL DEFAULT 'PENDING' CHECK (verify_status IN ('PENDING','VERIFIED','REJECTED')),
        reject_reason text,
        verified_at   timestamptz,
        rating_avg    numeric(2,1) NOT NULL DEFAULT 0,
        rating_count  int NOT NULL DEFAULT 0,
        ${AUDIT_COLUMNS_SQL}
      )`);
    await q.query(`CREATE UNIQUE INDEX uq_companies_tax ON companies(tax_code) WHERE deleted_at IS NULL`);
    await q.query(`CREATE UNIQUE INDEX uq_companies_slug ON companies(slug) WHERE deleted_at IS NULL`);
    await q.query(`CREATE INDEX idx_companies_status ON companies(verify_status)`);
    await q.query(
      `CREATE INDEX idx_companies_name_trgm ON companies USING gin (immutable_unaccent(lower(name)) gin_trgm_ops)`,
    );

    await q.query(`
      CREATE TABLE company_addresses (
        id             int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        company_id     int  NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        province_id    int  NOT NULL REFERENCES provinces(id),
        ward_id        int  REFERENCES wards(id),
        address_detail text NOT NULL,
        created_at     timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX idx_company_addresses_company ON company_addresses(company_id)`);
    await q.query(`CREATE INDEX idx_company_addresses_province ON company_addresses(province_id)`);

    await q.query(`
      CREATE TABLE company_members (
        id         int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        company_id int  NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        user_id    int  NOT NULL UNIQUE REFERENCES users(id),
        role       text NOT NULL CHECK (role IN ('OWNER','RECRUITER')),
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX idx_company_members_company ON company_members(company_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE company_members`);
    await q.query(`DROP TABLE company_addresses`);
    await q.query(`DROP TABLE companies`);
  }
}
