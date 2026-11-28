import type { DataSource } from 'typeorm';

const KEEP = new Set(['migrations', 'provinces', 'wards']);

/** Xóa sạch dữ liệu (trừ bảng tĩnh) giữa các file test, reset id về 1. */
export async function resetDb(ds: DataSource): Promise<void> {
  const rows: { tablename: string }[] = await ds.query(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
  );
  const tables = rows.map((r) => r.tablename).filter((t) => !KEEP.has(t));
  if (tables.length) {
    await ds.query(`TRUNCATE ${tables.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`);
  }
}
