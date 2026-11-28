import { DataSource } from 'typeorm';
import { migrations } from '../src/database/migrations/index.js';

/** Chạy 1 lần trước toàn bộ e2e: xóa schema DB test và chạy lại mọi migration. */
export default async function setup() {
  const ds = new DataSource({ type: 'postgres', url: process.env.DATABASE_URL, migrations });
  await ds.initialize();
  await ds.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await ds.runMigrations();
  await ds.destroy();
}
