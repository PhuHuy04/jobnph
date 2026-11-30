import type { INestApplication } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { demoKey, runDemoImages } from '../src/database/seeds/demo-images/index.js';
import { brandOf } from '../src/database/seeds/demo-images/logos.js';
import { demoCompany, REAL_BRANDS } from '../src/database/seeds/data/companies.js';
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
    // Tên đã bị loại khỏi bộ tên (trùng thương hiệu thật) cũng phải được đổi
    const demoB = await company('Công ty Cổ phần Nội thất Hòa Phát', 0);
    const real = await company('Công ty Thật', null, 'logo/2026/11/real.png');

    const male = await createUser(ds, { role: UserRole.CANDIDATE });
    const female = await createUser(ds, { role: UserRole.CANDIDATE });
    const realCand = await createUser(ds, { role: UserRole.CANDIDATE });
    await ds.query(
      `INSERT INTO candidate_profiles (user_id, full_name, gender, created_by) VALUES ($1,'A','MALE',0), ($2,'B','FEMALE',0), ($3,'C','MALE',NULL)`,
      [male.id, female.id, realCand.id],
    );

    const first = await runDemoImages(ds, { uploadDir: UPLOAD_DIR });
    expect(first.renamed).toBe(2);
    expect(first.companyUpdates).toBe(2);
    expect(first.candidateUpdates).toBe(2);

    type Row = { id: number; name: string; slug: string; website: string; logo_key: string | null; cover_key: string | null };
    const rows: Row[] = await ds.query(`SELECT id, name, slug, website, logo_key, cover_key FROM companies ORDER BY id`);
    const byId = new Map(rows.map((r) => [r.id, r]));
    // Tên kiểu cũ "Công ty TNHH Đại Việt 3" → bộ tên mới, kèm slug/website mới
    expect(byId.get(demoA)).toMatchObject({ name: demoCompany(0).name, website: `https://www.${demoCompany(0).domain}` });
    expect(byId.get(demoB)!.name).toBe(demoCompany(1).name);
    expect(byId.get(demoA)!.slug).toMatch(/^cong-ty-/);
    expect(byId.get(demoA)!.logo_key).toBe(demoKey.logo(demoA, demoCompany(0).name));
    expect(byId.get(demoB)!.logo_key).toBe(demoKey.logo(demoB, demoCompany(1).name));
    expect(byId.get(real)).toMatchObject({ name: 'Công ty Thật', slug: 'cong-ty-3', logo_key: 'logo/2026/11/real.png', cover_key: null });
    for (const r of [byId.get(demoA)!, byId.get(demoB)!]) {
      const logo = await readFile(join(root, r.logo_key!));
      expect(logo.subarray(0, 4)).toEqual(PNG); // PNG thật
      expect(existsSync(join(root, r.cover_key!))).toBe(true);
    }
    // Hai công ty khác nhau có logo khác nhau
    const [a, b] = await Promise.all([readFile(join(root, byId.get(demoA)!.logo_key!)), readFile(join(root, byId.get(demoB)!.logo_key!))]);
    expect(a.equals(b)).toBe(false);
    expect(existsSync(join(root, 'logo/2026/11/lion.png'))).toBe(false);

    const avatars: { user_id: number; avatar_key: string | null }[] = await ds.query(`SELECT user_id, avatar_key FROM candidate_profiles ORDER BY user_id`);
    const av = new Map(avatars.map((r) => [r.user_id, r.avatar_key]));
    expect(av.get(male.id)).toMatch(/^avatar\/demo\/male-\d+\.png$/);
    expect(av.get(female.id)).toMatch(/^avatar\/demo\/female-\d+\.png$/);
    expect(av.get(realCand.id)).toBeNull();

    // Chạy lại: không vẽ lại, không cập nhật gì
    expect(await runDemoImages(ds, { uploadDir: UPLOAD_DIR })).toEqual({ renamed: 0, rendered: 0, companyUpdates: 0, candidateUpdates: 0 });
  });

  it('tách tên thương hiệu và chữ viết tắt đúng với tên tiếng Việt', () => {
    expect(brandOf('Công ty TNHH Thương mại Phương Nam 12')).toEqual({ brand: 'Phương Nam', initials: 'PN' });
    expect(brandOf('Công ty Cổ phần Công nghệ Đại Việt 9')).toEqual({ brand: 'Đại Việt', initials: 'ĐV' });
    expect(brandOf('Công ty TNHH MTV Tân Á 7')).toEqual({ brand: 'Tân Á', initials: 'TÁ' });
    expect(brandOf('Công ty Cổ phần Đầu tư Xây dựng Vĩnh Long')).toEqual({ brand: 'Vĩnh Long', initials: 'VL' });
    expect(brandOf('Công ty TNHH MTV Thương mại Dịch vụ Phú Sơn')).toEqual({ brand: 'Phú Sơn', initials: 'PS' });
    expect(brandOf('Công ty TNHH Pixel Forge Việt Nam')).toEqual({ brand: 'Pixel Forge', initials: 'PF' });
  });

  it('bộ tên mới: 300 công ty đầu không trùng tên, không dùng thương hiệu thật, có tên miền và giới thiệu riêng', () => {
    const list = Array.from({ length: 300 }, (_, i) => demoCompany(i));
    expect(new Set(list.map((c) => c.name)).size).toBe(300);
    for (const c of list) expect(REAL_BRANDS.has(c.brand)).toBe(false);
    for (const c of list.slice(0, 20)) {
      expect(c.domain).toMatch(/^[a-z0-9]+-[a-z]+\.vn$/);
      expect(c.description).toContain(c.name);
    }
  });
});
