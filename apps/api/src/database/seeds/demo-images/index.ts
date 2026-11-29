/**
 * Ảnh minh họa cho dữ liệu demo: logo + ảnh bìa công ty, ảnh đại diện ứng viên.
 *
 * - Chỉ đụng vào dòng do seed demo tạo (created_by = DEMO_MARK). Tài khoản thật không bị ảnh hưởng.
 * - Chạy lại bao nhiêu lần cũng được: file đã có thì không vẽ lại; dòng đã đúng ảnh thì bỏ qua.
 * - Tài khoản demo bị khóa sửa ảnh (DEMO_LOCK), nên mỗi lần chạy sẽ đưa ảnh demo về đúng bộ ảnh này
 *   (kể cả khi trước đó ai đó lỡ tải ảnh khác lên) — ảnh cũ bị thay được xóa khỏi ổ đĩa.
 * - File nằm trong thư mục ".../demo/" và có thể dùng chung giữa nhiều dòng; StorageService.remove
 *   không bao giờ xóa file trong thư mục này.
 */
import { Resvg } from '@resvg/resvg-js';
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DataSource } from 'typeorm';
import { isDemoAssetKey } from '../../../modules/storage/storage.service.js';
import { AVATARS_PER_GENDER, avatarSvg, type AvatarGender } from './avatars.js';
import { COVER_PATTERNS, coverSvg } from './covers.js';
import { logoSvg, logoVariant } from './logos.js';
import { DEMO_MARK } from '../demo.seed.js';

const FONT_DIR = fileURLToPath(new URL('./fonts/', import.meta.url));
const FONT_FILES = ['BeVietnamPro-Bold.ttf', 'BeVietnamPro-SemiBold.ttf', 'Poppins-Bold.ttf', 'CrimsonText-Bold.ttf'].map((f) => FONT_DIR + f);

/** Key lưu trong DB cho ảnh demo (đường dẫn tương đối trong UPLOAD_DIR). */
export const demoKey = {
  logo: (companyId: number) => `logo/demo/company-${companyId}.png`,
  cover: (palette: number, pattern: number) => `cover/demo/cover-${palette}-${pattern}.png`,
  avatar: (gender: AvatarGender, n: number) => `avatar/demo/${gender.toLowerCase()}-${n}.png`,
};


type Options = { uploadDir: string; log?: (s: string) => void };

export async function runDemoImages(ds: DataSource, { uploadDir, log = () => undefined }: Options) {
  const root = resolve(process.cwd(), uploadDir);
  const abs = (key: string) => {
    const p = resolve(root, key);
    if (!p.startsWith(root + sep)) throw new Error(`Key không hợp lệ: ${key}`);
    return p;
  };
  let rendered = 0;
  /** Vẽ SVG → PNG nếu file chưa có. */
  const ensure = async (key: string, svg: () => string, width: number) => {
    const file = abs(key);
    if (existsSync(file)) return;
    const png = new Resvg(svg(), {
      fitTo: { mode: 'width', value: width },
      font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'Be Vietnam Pro' },
    })
      .render()
      .asPng();
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, png);
    rendered += 1;
  };
  /** Ảnh cũ (không phải ảnh demo) bị thay thế → xóa file cho gọn ổ đĩa. */
  const dropOld = async (oldKeys: (string | null)[], keep: Set<string>) => {
    for (const k of oldKeys) if (k && !isDemoAssetKey(k) && !keep.has(k)) await rm(abs(k), { force: true });
  };

  // ---------- Công ty: logo riêng từng công ty, ảnh bìa theo bảng màu của logo ----------
  const companies: { id: number; name: string; logo_key: string | null; cover_key: string | null }[] = await ds.query(
    `SELECT id, name, logo_key, cover_key FROM companies WHERE created_by = $1 AND deleted_at IS NULL ORDER BY id`,
    [DEMO_MARK],
  );
  let companyUpdates = 0;
  for (const [i, c] of companies.entries()) {
    const { palette } = logoVariant(i);
    const pattern = c.id % COVER_PATTERNS;
    const logo = demoKey.logo(c.id);
    const cover = demoKey.cover(palette, pattern);
    await ensure(logo, () => logoSvg(c.name, i), 256);
    await ensure(cover, () => coverSvg(palette, pattern), 1200);
    if (c.logo_key !== logo || c.cover_key !== cover) {
      await ds.query(`UPDATE companies SET logo_key = $2, cover_key = $3 WHERE id = $1`, [c.id, logo, cover]);
      await dropOld([c.logo_key, c.cover_key], new Set([logo, cover]));
      companyUpdates += 1;
    }
  }

  // ---------- Ứng viên: bộ ảnh đại diện theo giới tính, dùng chung ----------
  const candidates: { user_id: number; gender: AvatarGender | null; avatar_key: string | null }[] = await ds.query(
    `SELECT user_id, gender, avatar_key FROM candidate_profiles WHERE created_by = $1 ORDER BY user_id`,
    [DEMO_MARK],
  );
  for (const g of ['MALE', 'FEMALE', 'OTHER'] as const) {
    for (let n = 0; n < AVATARS_PER_GENDER; n++) await ensure(demoKey.avatar(g, n), () => avatarSvg(g, n), 256);
  }
  const changes = candidates
    .map((c) => ({ ...c, key: demoKey.avatar(c.gender ?? 'OTHER', c.user_id % AVATARS_PER_GENDER) }))
    .filter((c) => c.avatar_key !== c.key);
  if (changes.length) {
    await ds.query(
      `UPDATE candidate_profiles cp SET avatar_key = v.key
         FROM unnest($1::int[], $2::text[]) AS v(user_id, key)
        WHERE cp.user_id = v.user_id`,
      [changes.map((c) => c.user_id), changes.map((c) => c.key)],
    );
    for (const c of changes) await dropOld([c.avatar_key], new Set());
  }

  log(`Ảnh demo: vẽ mới ${rendered} file, cập nhật ${companyUpdates} công ty, ${changes.length} ứng viên`);
  return { rendered, companyUpdates, candidateUpdates: changes.length };
}
