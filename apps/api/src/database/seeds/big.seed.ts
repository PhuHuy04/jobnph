import bcrypt from 'bcrypt';
import type { DataSource } from 'typeorm';
import { bcryptRounds } from '../../common/utils/hash.js';
import { vnToday } from '../../common/utils/vn-date.js';
import { cleanupDemo, DEMO_PASSWORD } from './demo.seed.js';

/** Dữ liệu lớn đánh dấu created_by = -1 (khác dữ liệu demo = 0). */
export const BIG_MARK = -1;

/**
 * Seed quy mô lớn giống bộ dữ liệu mẫu của khóa học (mặc định 10.000 công ty, 1.000.000 ứng viên) để
 * thử hiệu năng tìm kiếm / phân trang / index. Viết bằng SQL generate_series, chạy theo lô.
 * Cần chạy seed:demo trước (dùng lại ngành nghề và file CV mẫu).
 */
export async function runBigSeed(
  ds: DataSource,
  opts: { companies?: number; candidates?: number; batch?: number; log?: (s: string) => void } = {},
) {
  const nCompanies = opts.companies ?? 10_000;
  const nCandidates = opts.candidates ?? 1_000_000;
  const batch = opts.batch ?? 100_000;
  const log = opts.log ?? (() => {});
  const today = vnToday();

  log('Xóa dữ liệu lớn cũ…');
  await cleanupDemo(ds, BIG_MARK);
  const hash = await bcrypt.hash(DEMO_PASSWORD, bcryptRounds());

  log(`Tạo ${nCompanies} công ty + tin tuyển dụng…`);
  await ds.query(
    `
    WITH c AS (
      INSERT INTO companies (tax_code, name, slug, size, description, verify_status, verified_at, created_by)
      SELECT '09' || lpad(g::text, 8, '0'),
             'Công ty ' || (ARRAY['TNHH','Cổ phần','TNHH MTV'])[1 + g % 3] || ' Dữ Liệu Lớn ' || g,
             'cong-ty-du-lieu-lon-' || g,
             (ARRAY['10-49','50-199','200-499'])[1 + g % 3],
             '<p>Công ty dữ liệu mẫu số ' || g || '</p>', 'VERIFIED', now(), ${BIG_MARK}
      FROM generate_series(1, $1::int) g
      RETURNING id
    )
    INSERT INTO company_addresses (company_id, province_id, ward_id, address_detail)
    SELECT c.id, w.province_id, w.id, (1 + c.id % 300) || ' Nguyễn Trãi'
    FROM c CROSS JOIN LATERAL (SELECT id, province_id FROM wards ORDER BY md5(c.id::text || id::text) LIMIT 1) w`,
    [nCompanies],
  );
  await ds.query(
    `
    INSERT INTO jobs (company_id, category_id, title, slug, description, level, experience_min, quantity,
                      salary_min, salary_max, work_type, due_date, status, published_at, created_by)
    SELECT c.id, cat.id,
           (ARRAY['Backend Developer','Frontend Developer','Kế toán tổng hợp','Chuyên viên Marketing','Chuyên viên Nhân sự',
                  'Nhân viên Kinh doanh','Data Analyst','Thiết kế đồ họa','Tester','Quản lý dự án'])[1 + (c.id + s) % 10]
             || ' (mã ' || c.id || '-' || s || ')',
           'big-job-' || c.id || '-' || s,
           '<p>Mô tả công việc dữ liệu lớn, lập báo cáo và phát triển sản phẩm.</p>',
           (ARRAY['FRESHER','JUNIOR','MIDDLE','SENIOR'])[1 + s % 4], s % 6, 1 + s % 5,
           (5 + (c.id + s) % 30) * 1000000, (10 + (c.id + s) % 30) * 1000000,
           (ARRAY['FULL_TIME','PART_TIME','REMOTE','HYBRID'])[1 + s % 4],
           ($1::date + (7 + (c.id + s) % 80)), 'PUBLISHED', now() - ((c.id + s) % 720) * interval '1 hour', ${BIG_MARK}
    FROM companies c
    CROSS JOIN LATERAL generate_series(1, (c.id % 11)) s
    CROSS JOIN LATERAL (SELECT id FROM categories WHERE parent_id IS NOT NULL ORDER BY md5(c.id::text || s::text || id::text) LIMIT 1) cat
    WHERE c.created_by = ${BIG_MARK}`,
    [today],
  );
  await ds.query(`
    INSERT INTO job_locations (job_id, province_id, ward_id, address)
    SELECT j.id, a.province_id, a.ward_id, a.address_detail
    FROM jobs j JOIN company_addresses a ON a.company_id = j.company_id
    WHERE j.created_by = ${BIG_MARK}`);

  // Tin của seed lớn được chèn trong 1 câu lệnh → id liên tiếp từ minJob đến minJob + jobCount - 1
  const [{ minjob, jobcount }] = await ds.query(
    `SELECT min(id) AS minjob, count(*)::int AS jobcount FROM jobs WHERE created_by = ${BIG_MARK}`,
  );

  for (let start = 1; start <= nCandidates; start += batch) {
    const end = Math.min(start + batch - 1, nCandidates);
    log(`Ứng viên ${start}–${end}…`);
    await ds.transaction(async (m) => {
      const [{ maxid }] = await m.query(`SELECT coalesce(max(id), 0) AS maxid FROM users`);
      await m.query(
        `
        WITH u AS (
          INSERT INTO users (email, password_hash, full_name, role, email_verified_at, created_by)
          SELECT 'big' || g || '@big.jobnph.local', $3::text,
                 (ARRAY['Nguyễn','Trần','Lê','Phạm','Hoàng'])[1 + g % 5] || ' ' || (ARRAY['Văn','Thị','Minh','Ngọc'])[1 + g % 4]
                   || ' ' || (ARRAY['An','Bình','Hà','Linh','Nam','Vy'])[1 + g % 6],
                 'CANDIDATE', now(), ${BIG_MARK}
          FROM generate_series($1::int, $2::int) g
          RETURNING id, full_name
        ), p AS (
          INSERT INTO candidate_profiles (user_id, full_name, province_id, years_exp, created_by)
          SELECT u.id, u.full_name, (ARRAY[1,79,48,31,92])[1 + u.id % 5], u.id % 10, ${BIG_MARK} FROM u
          RETURNING user_id
        )
        INSERT INTO cvs (candidate_id, title, file_key, file_name, file_size, is_default, created_by)
        SELECT p.user_id, 'CV ứng viên', 'cv/demo/sample-' || (1 + p.user_id % 10) || '.pdf', 'cv.pdf', 900, true, ${BIG_MARK}
        FROM p`,
        [start, end, hash],
      );
      if (!jobcount) return;
      // ~60% ứng viên nộp 1–3 tin (không trùng), mỗi hồ sơ có 1 dòng lịch sử APPLIED
      await m.query(
        `
        WITH picked AS (
          SELECT DISTINCT cv.candidate_id, cv.id AS cv_id, cv.file_key,
                 $2::int + ((cv.candidate_id * 7 + k * 13) % $3::int) AS job_id
          FROM cvs cv
          CROSS JOIN LATERAL generate_series(1, 1 + cv.candidate_id % 3) k
          WHERE cv.candidate_id > $1::int AND cv.created_by = ${BIG_MARK} AND cv.candidate_id % 10 < 6
        ), a AS (
          INSERT INTO applications (job_id, candidate_id, cv_id, cv_file_key_snapshot, cv_file_name, cv_title, status, created_by)
          SELECT job_id, candidate_id, cv_id, replace(file_key, 'cv/demo/', 'cv-snapshot/demo/'), 'cv.pdf', 'CV ứng viên', 'APPLIED', ${BIG_MARK}
          FROM picked
          ON CONFLICT DO NOTHING
          RETURNING id
        )
        INSERT INTO application_status_history (application_id, from_status, to_status)
        SELECT id, NULL, 'APPLIED' FROM a`,
        [maxid, minjob, jobcount],
      );
    });
  }
  await ds.query('ANALYZE');
  log('Xong seed lớn.');
}
