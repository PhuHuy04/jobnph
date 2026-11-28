import type { DataSource, EntityManager } from 'typeorm';

/** Kiểm tra một bảng đã tồn tại chưa (bảng do migration sau tạo). */
export async function tableExists(db: DataSource | EntityManager, table: string): Promise<boolean> {
  const [{ ok }] = await db.query(`SELECT to_regclass($1) IS NOT NULL AS ok`, [`public.${table}`]);
  return ok;
}
