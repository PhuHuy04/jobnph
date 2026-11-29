import type { INestApplication } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { demoKey, runDemoImages } from '../src/database/seeds/demo-images/index.js';
import { brandOf } from '../src/database/seeds/demo-images/logos.js';
import { createUser } from './utils/factories.js';
import { resetDb } from './utils/db.js';
import { createTestApp } from './utils/test-app.js';

const UPLOAD_DIR = './data/test-uploads-demo-images';
const root = resolve(process.cwd(), UPLOAD_DIR);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

describe('Ảnh minh họa dữ liệu demo (seed images)', () => {
  let app: INestApplication;
  let ds: DataSource;

  let seq = 0;
  async function company(name: string, createdBy: number | null, logoKey: string | null = null) {
    seq += 1;
    const [row] = await ds.query(
      `INSERT INTO companies (tax_code, name, slug, verify_status, logo_key, created_by)
       VALUES ($1, $2, $3, 'VERIFIED', $4, $5) RETURNING id`,
      [String(1_000_000_000 + seq), name, `cong-ty-${seq}`, logoKey, createdBy],
    );
    return row.id as number;
  }

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    await rm(root, { recursive: true, force: true });
  });
  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
    await app.close();
  });

  it('gắn logo + ảnh bìa riêng cho công ty demo, ảnh đại diện theo giới tính; không đụng dữ liệu thật', async () => {
    // Ảnh ai đó lỡ tải lên công ty demo trước khi có khóa demo → sẽ bị thay và xóa file
    await mkdir(join(root, 'logo/2026/11'), { recursive: true });
    await writeFile(join(root, 'logo/2026/11/lion.png'), PNG);
    const demoA = await company('Công ty TNHH Đại Việt 3', 0, 'logo/2026/11/lion.png');
    const demoB = await company('Công ty TNHH Đại Việt 8', 0);
    const real = await company('Công ty Thật', null, 'logo/2026/11/real.png');

    const male = await createUser(ds, { role: UserRole.CANDIDATE });
    const female = await createUser(ds, { role: UserRole.CANDIDATE });
    const realCand = await createUser(ds, { role: UserRole.CANDIDATE });
    await ds.query(
      `INSERT INTO candidate_profiles (user_id, full_name, gender, created_by) VALUES ($1,'A','MALE',0), ($2,'B','FEMALE',0), ($3,'C','MALE',NULL)`,
      [male.id, female.id, realCand.id],
    );

    const first = await runDemoImages(ds, { uploadDir: UPLOAD_DIR });
    expect(first.companyUpdates).toBe(2);
    expect(first.candidateUpdates).toBe(2);

    const rows: { id: number; logo_key: string | null; cover_key: string | null }[] = await ds.query(`SELECT id, logo_key, cover_key FROM companies ORDER BY id`);
    const byId = new Map(rows.map((r) => [r.id, r]));
    expect(byId.get(demoA)!.logo_key).toBe(demoKey.logo(demoA));
    expect(byId.get(demoB)!.logo_key).toBe(demoKey.logo(demoB));
    expect(byId.get(real)).toMatchObject({ logo_key: 'logo/2026/11/real.png', cover_key: null });
    for (const r of [byId.get(demoA)!, byId.get(demoB)!]) {
      const logo = await readFile(join(root, r.logo_key!));
      expect(logo.subarray(0, 4)).toEqual(PNG); // PNG thật
      expect(existsSync(join(root, r.cover_key!))).toBe(true);
    }
    // Hai công ty cùng tên thương hiệu vẫn có logo khác nhau
    const [a, b] = await Promise.all([readFile(join(root, demoKey.logo(demoA))), readFile(join(root, demoKey.logo(demoB)))]);
    expect(a.equals(b)).toBe(false);
    expect(existsSync(join(root, 'logo/2026/11/lion.png'))).toBe(false);

    const avatars: { user_id: number; avatar_key: string | null }[] = await ds.query(`SELECT user_id, avatar_key FROM candidate_profiles ORDER BY user_id`);
    const av = new Map(avatars.map((r) => [r.user_id, r.avatar_key]));
    expect(av.get(male.id)).toMatch(/^avatar\/demo\/male-\d+\.png$/);
    expect(av.get(female.id)).toMatch(/^avatar\/demo\/female-\d+\.png$/);
    expect(av.get(realCand.id)).toBeNull();

    // Chạy lại: không vẽ lại, không cập nhật gì
    expect(await runDemoImages(ds, { uploadDir: UPLOAD_DIR })).toEqual({ rendered: 0, companyUpdates: 0, candidateUpdates: 0 });
  });

  it('tách tên thương hiệu và chữ viết tắt đúng với tên tiếng Việt', () => {
    expect(brandOf('Công ty TNHH Thương mại Phương Nam 12')).toEqual({ brand: 'Phương Nam', initials: 'PN' });
    expect(brandOf('Công ty Cổ phần Công nghệ Đại Việt 9')).toEqual({ brand: 'Đại Việt', initials: 'ĐV' });
    expect(brandOf('Công ty TNHH MTV Tân Á 7')).toEqual({ brand: 'Tân Á', initials: 'TÁ' });
  });
});
