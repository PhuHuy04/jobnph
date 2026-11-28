/**
 * Chuẩn bị E2E (chạy TRƯỚC khi bật API): tạo DB riêng jobnph_e2e, xóa sạch, chạy migration + dữ liệu demo.
 * Tách DB riêng để chạy E2E không làm bẩn DB dev (jobnph) và DB test của backend (jobnph_test).
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { E2E } from './env.mjs';

const admin = new pg.Client({ connectionString: E2E.adminDbUrl });
await admin.connect();
const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [E2E.dbName]);
if (!exists.rowCount) await admin.query(`CREATE DATABASE ${E2E.dbName}`);
await admin.end();

const db = new pg.Client({ connectionString: E2E.databaseUrl });
await db.connect();
await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
await db.end();

for (const dir of [E2E.mailDir, E2E.uploadDir]) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

const apiDir = fileURLToPath(new URL('../../api/', import.meta.url));
// Luôn build lại API: E2E phải chạy trên code MỚI NHẤT, không phải dist cũ
const build = spawnSync('npm', ['run', 'build'], { cwd: apiDir, stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);

const r = spawnSync('npx', ['tsx', 'src/database/seeds/run-seed.ts', 'demo'], {
  cwd: apiDir,
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: E2E.databaseUrl, UPLOAD_DIR: E2E.uploadDir },
});
if (r.status !== 0) process.exit(r.status ?? 1);
console.log(`[e2e] DB ${E2E.dbName} sẵn sàng`);
