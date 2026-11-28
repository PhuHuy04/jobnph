/**
 * Lệnh quản lý migration:
 *   npm run migration:run     — chạy các migration chưa chạy
 *   npm run migration:revert  — lùi migration gần nhất
 *   npm run migration:show    — xem migration nào đã/chưa chạy
 */
import { createDataSource } from '../config/data-source.js';

// Đọc .env nếu có (dev). CI/production truyền biến môi trường trực tiếp, không có file → bỏ qua.
try {
  process.loadEnvFile?.('.env');
} catch {
  /* không có .env */
}
const cmd = process.argv[2];
const ds = createDataSource();
await ds.initialize();
try {
  if (cmd === 'run') {
    const done = await ds.runMigrations({ transaction: 'each' });
    console.log(done.length ? `Đã chạy ${done.length} migration` : 'Không có migration mới');
  } else if (cmd === 'revert') {
    await ds.undoLastMigration();
    console.log('Đã lùi 1 migration');
  } else if (cmd === 'show') {
    await ds.showMigrations();
  } else {
    console.log('Dùng: run | revert | show');
    process.exitCode = 1;
  }
} finally {
  await ds.destroy();
}
