/**
 * Lệnh seed:
 *   npm run seed:demo   — dữ liệu demo (~1 phút), chạy lại được nhiều lần
 *   npm run seed:big    — dữ liệu lớn như bộ dữ liệu mẫu (10k công ty, 1 triệu ứng viên, vài phút)
 *   npm run seed:admin  — chỉ tạo/cập nhật tài khoản admin từ ADMIN_EMAIL / ADMIN_PASSWORD (production)
 *   npm run seed:images — logo, ảnh bìa, ảnh đại diện cho dữ liệu demo (chạy lại được; deploy gọi mỗi lần)
 */
import bcrypt from 'bcrypt';
import { createDataSource } from '../../config/data-source.js';
import { bcryptRounds } from '../../common/utils/hash.js';
import { runBigSeed } from './big.seed.js';
import { runDemoImages } from './demo-images/index.js';
import { runDemoSeed } from './demo.seed.js';

// Đọc .env nếu có (dev). CI/production truyền biến môi trường trực tiếp, không có file → bỏ qua.
try {
  process.loadEnvFile?.('.env');
} catch {
  /* không có .env */
}
const cmd = process.argv[2];
const ds = createDataSource();
await ds.initialize();
const log = (s: string) => console.log(`[seed] ${s}`);
try {
  // Seed luôn chạy trên schema mới nhất
  const done = await ds.runMigrations({ transaction: 'each' });
  if (done.length) log(`Đã chạy ${done.length} migration còn thiếu`);
  if (cmd === 'demo') {
    await runDemoSeed(ds, { uploadDir: process.env.UPLOAD_DIR ?? './data/uploads', log });
    await runDemoImages(ds, { uploadDir: process.env.UPLOAD_DIR ?? './data/uploads', log });
  } else if (cmd === 'images') {
    await runDemoImages(ds, { uploadDir: process.env.UPLOAD_DIR ?? './data/uploads', log });
  } else if (cmd === 'big') {
    await runBigSeed(ds, { log });
  } else if (cmd === 'admin') {
    const email = (process.env.ADMIN_EMAIL ?? '').toLowerCase();
    const password = process.env.ADMIN_PASSWORD ?? '';
    if (!email || password.length < 8) throw new Error('Cần ADMIN_EMAIL và ADMIN_PASSWORD (≥ 8 ký tự)');
    const hash = await bcrypt.hash(password, bcryptRounds());
    await ds.query(
      `INSERT INTO users (email, password_hash, full_name, role, email_verified_at)
       VALUES ($1, $2, 'Quản trị viên', 'ADMIN', now())
       ON CONFLICT (email) WHERE deleted_at IS NULL DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'ADMIN', status = 'ACTIVE'`,
      [email, hash],
    );
    log(`Đã tạo/cập nhật admin ${email}`);
  } else {
    console.log('Dùng: demo | images | big | admin');
    process.exitCode = 1;
  }
} finally {
  await ds.destroy();
}
