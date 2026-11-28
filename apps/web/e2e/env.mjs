// Cấu hình chung cho E2E (dùng ở prepare.mjs, playwright.config.ts, helpers.ts)
import { fileURLToPath } from 'node:url';

const pgPort = process.env.PGPORT ?? '5433';
export const E2E = {
  dbName: 'jobnph_e2e',
  databaseUrl: process.env.E2E_DATABASE_URL ?? `postgres://jobnph:jobnph@localhost:${pgPort}/jobnph_e2e`,
  adminDbUrl: process.env.E2E_ADMIN_DATABASE_URL ?? `postgres://jobnph:jobnph@localhost:${pgPort}/postgres`,
  apiPort: 3100,
  webPort: 4173,
  smtpPort: 2526,
  mailDir: fileURLToPath(new URL('./.mail/', import.meta.url)),
  uploadDir: fileURLToPath(new URL('./.uploads/', import.meta.url)),
};
