import bcrypt from 'bcrypt';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { DataSource } from 'typeorm';
import { ApplicationStatus as A } from '../../common/enums.js';
import { bcryptRounds } from '../../common/utils/hash.js';
import { toSlug } from '../../common/utils/slug.js';
import { addDays, vnToday } from '../../common/utils/vn-date.js';
import {
  CATEGORY_TREE,
  COMPANY_NAMES,
  COMPANY_TYPES,
  FIRST_NAMES,
  HOT_PROVINCES,
  JOB_TITLES,
  LAST_NAMES,
  MIDDLE_NAMES,
  QUALIFICATIONS,
  SKILLS,
  STREETS,
  WORKING_TIMES,
} from './data/catalog.js';
import { seedLayer2 } from './layer2.seed.js';
import { simplePdf } from './simple-pdf.js';

export const DEMO_PASSWORD = 'Demo@123';
/** Dữ liệu demo đánh dấu bằng created_by = 0 → chạy lại seed thì xóa đúng phần này. */
export const DEMO_MARK = 0;
const SAMPLE_CVS = 10;

/** PRNG có seed cố định → mỗi lần seed ra cùng một bộ dữ liệu (dễ demo, dễ so sánh). */
export function prng(seed: number) {
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)],
    chance: (p: number) => next() < p,
  };
}

/** Thời điểm rải đều trong 90 ngày gần nhất theo chỉ số (xác định, không tốn số ngẫu nhiên). */
const spreadDate = (i: number) => new Date(Date.now() - ((i * 7919) % (90 * 24)) * 3600_000 - 60_000);

/** Chèn nhiều dòng một lúc bằng unnest(mảng) — nhanh hơn rất nhiều so với chèn từng dòng. */
export async function bulkInsert(
  ds: DataSource,
  table: string,
  cols: { name: string; type: string; values: unknown[] }[],
  returning = '',
  chunk = 5000,
): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  const n = cols[0].values.length;
  for (let i = 0; i < n; i += chunk) {
    const params = cols.map((c) => c.values.slice(i, i + chunk));
    const sel = cols.map((c, k) => `$${k + 1}::${c.type}[]`).join(', ');
    const rows = await ds.query(
      `INSERT INTO ${table} (${cols.map((c) => c.name).join(', ')}) SELECT * FROM unnest(${sel}) ${returning ? `RETURNING ${returning}` : ''}`,
      params,
    );
    if (returning) out.push(...rows);
  }
  return out;
}

export async function cleanupDemo(ds: DataSource, mark = DEMO_MARK) {
  const demoUsers = `SELECT id FROM users WHERE created_by = ${mark}`;
  const demoCompanies = `SELECT id FROM companies WHERE created_by = ${mark}`;
  const demoJobs = `SELECT id FROM jobs WHERE created_by = ${mark} OR company_id IN (${demoCompanies})`;
  await ds.transaction(async (m) => {
    await m.query(`DELETE FROM notifications WHERE user_id IN (${demoUsers})`);
    await m.query(`DELETE FROM saved_jobs WHERE candidate_id IN (${demoUsers}) OR job_id IN (${demoJobs})`);
    await m.query(`DELETE FROM applications WHERE job_id IN (${demoJobs}) OR candidate_id IN (${demoUsers})`);
    await m.query(`DELETE FROM jobs WHERE id IN (${demoJobs})`);
    await m.query(`DELETE FROM cvs WHERE candidate_id IN (${demoUsers})`);
    await m.query(`DELETE FROM company_members WHERE user_id IN (${demoUsers}) OR company_id IN (${demoCompanies})`);
    await m.query(`DELETE FROM companies WHERE created_by = ${mark}`);
    await m.query(`DELETE FROM users WHERE created_by = ${mark}`);
    if (mark === DEMO_MARK) {
      await m.query(`DELETE FROM skills WHERE created_by = ${mark}`);
      await m.query(`DELETE FROM categories WHERE created_by = ${mark} AND parent_id IS NOT NULL`);
      await m.query(`DELETE FROM categories WHERE created_by = ${mark}`);
    }
  });
}

/** Ghi 10 file CV mẫu (dùng chung cho mọi CV demo) vào thư mục upload. */
async function writeSampleCvs(uploadDir: string) {
  const root = resolve(uploadDir);
  for (const folder of ['cv/demo', 'cv-snapshot/demo']) {
    await mkdir(join(root, folder), { recursive: true });
    for (let i = 1; i <= SAMPLE_CVS; i++) {
      await writeFile(
        join(root, folder, `sample-${i}.pdf`),
        simplePdf([
          `CV mau so ${i} - JobNPH`,
          'Ho ten: Ung vien demo',
          'Email: ungvien@jobnph.local',
          'Muc tieu: Phat trien ban than trong moi truong chuyen nghiep',
          'Kinh nghiem: 2 nam tai cong ty phan mem',
          'Hoc van: Dai hoc Thang Long',
          'Ky nang: Giao tiep, Lam viec nhom, Tieng Anh',
        ]),
      );
    }
  }
}

export async function runDemoSeed(ds: DataSource, opts: { uploadDir: string; log?: (s: string) => void }) {
  const log = opts.log ?? (() => {});
  const r = prng(2026);
  const today = vnToday();

  log('Xóa dữ liệu demo cũ…');
  await cleanupDemo(ds);
  await writeSampleCvs(opts.uploadDir);
  const hash = await bcrypt.hash(DEMO_PASSWORD, bcryptRounds());

  // ---------- Ngành nghề & kỹ năng ----------
  log('Ngành nghề, kỹ năng…');
  const parentNames = Object.keys(CATEGORY_TREE);
  const parents = await bulkInsert(
    ds,
    'categories',
    [
      { name: 'name', type: 'text', values: parentNames },
      { name: 'slug', type: 'text', values: parentNames.map(toSlug) },
      { name: 'sort_order', type: 'int', values: parentNames.map((_, i) => i) },
      { name: 'created_by', type: 'int', values: parentNames.map(() => DEMO_MARK) },
    ],
    'id, name',
  );
  const childRows = parents.flatMap((p) => CATEGORY_TREE[p.name as string].map((c) => ({ parentId: p.id as number, name: c })));
  const children = await bulkInsert(
    ds,
    'categories',
    [
      { name: 'name', type: 'text', values: childRows.map((c) => c.name) },
      { name: 'slug', type: 'text', values: childRows.map((c) => toSlug(c.name)) },
      { name: 'parent_id', type: 'int', values: childRows.map((c) => c.parentId) },
      { name: 'created_by', type: 'int', values: childRows.map(() => DEMO_MARK) },
    ],
    'id, name',
  );
  await bulkInsert(ds, 'skills', [
    { name: 'name', type: 'citext', values: SKILLS },
    { name: 'slug', type: 'text', values: SKILLS.map(toSlug) },
    { name: 'created_by', type: 'int', values: SKILLS.map(() => DEMO_MARK) },
  ]);

  // ---------- Tài khoản ----------
  log('Tài khoản…');
  const name = () => `${r.pick(LAST_NAMES)} ${r.pick(MIDDLE_NAMES)} ${r.pick(FIRST_NAMES)}`;
  const users: { email: string; fullName: string; role: string }[] = [
    { email: 'admin@jobnph.local', fullName: 'Quản trị viên JobNPH', role: 'ADMIN' },
  ];
  for (let i = 1; i <= 200; i++) {
    users.push({ email: i <= 5 ? `ntd${i}@jobnph.local` : `hr${i}@demo.jobnph.local`, fullName: name(), role: 'EMPLOYER' });
  }
  for (let i = 1; i <= 5000; i++) {
    users.push({ email: i <= 5 ? `uv${i}@jobnph.local` : `ungvien${i}@demo.jobnph.local`, fullName: name(), role: 'CANDIDATE' });
  }
  const userRows = await bulkInsert(
    ds,
    'users',
    [
      { name: 'email', type: 'citext', values: users.map((u) => u.email) },
      { name: 'password_hash', type: 'text', values: users.map(() => hash) },
      { name: 'full_name', type: 'text', values: users.map((u) => u.fullName) },
      { name: 'role', type: 'text', values: users.map((u) => u.role) },
      { name: 'email_verified_at', type: 'timestamptz', values: users.map(() => new Date()) },
      { name: 'created_at', type: 'timestamptz', values: users.map((_, i) => spreadDate(i)) },
      { name: 'created_by', type: 'int', values: users.map(() => DEMO_MARK) },
    ],
    'id, email, role, full_name',
  );
  const employerIds = userRows.filter((u) => u.role === 'EMPLOYER').map((u) => u.id as number);
  const candidates = userRows.filter((u) => u.role === 'CANDIDATE') as { id: number; full_name: string; email: string }[];

  // ---------- Hồ sơ ứng viên + CV ----------
  log('Hồ sơ ứng viên, CV…');
  const wards: { id: number; province_id: number }[] = await ds.query(`SELECT id, province_id FROM wards`);
  const wardsByProvince = new Map<number, number[]>();
  for (const w of wards) wardsByProvince.set(w.province_id, [...(wardsByProvince.get(w.province_id) ?? []), w.id]);
  const allProvinces = [...wardsByProvince.keys()];
  const pickPlace = () => {
    const p = r.chance(0.7) ? r.pick(HOT_PROVINCES) : r.pick(allProvinces);
    return { provinceId: p, wardId: r.pick(wardsByProvince.get(p)!) };
  };
  const places = candidates.map(() => pickPlace());
  const headlines = ['Fullstack Developer', 'Nhân viên kinh doanh', 'Kế toán viên', 'Chuyên viên Marketing', 'Sinh viên mới tốt nghiệp', 'Thiết kế đồ họa', 'Chuyên viên nhân sự'];
  await bulkInsert(ds, 'candidate_profiles', [
    { name: 'user_id', type: 'int', values: candidates.map((c) => c.id) },
    { name: 'full_name', type: 'text', values: candidates.map((c) => c.full_name) },
    { name: 'phone', type: 'text', values: candidates.map(() => `0${r.pick(['3', '5', '7', '8', '9'])}${String(r.int(0, 99_999_999)).padStart(8, '0')}`) },
    { name: 'gender', type: 'text', values: candidates.map(() => r.pick(['MALE', 'FEMALE', 'MALE', 'FEMALE', 'OTHER'])) },
    { name: 'dob', type: 'date', values: candidates.map(() => `${r.int(1985, 2004)}-${String(r.int(1, 12)).padStart(2, '0')}-${String(r.int(1, 28)).padStart(2, '0')}`) },
    { name: 'headline', type: 'text', values: candidates.map(() => r.pick(headlines)) },
    { name: 'province_id', type: 'int', values: places.map((p) => p.provinceId) },
    { name: 'ward_id', type: 'int', values: places.map((p) => p.wardId) },
    { name: 'address', type: 'text', values: candidates.map(() => `${r.int(1, 300)} ${r.pick(STREETS)}`) },
    { name: 'years_exp', type: 'smallint', values: candidates.map(() => r.int(0, 10)) },
    { name: 'desired_salary', type: 'int', values: candidates.map(() => r.int(7, 40) * 1_000_000) },
    { name: 'open_to_work', type: 'bool', values: candidates.map(() => r.chance(0.85)) },
    { name: 'created_by', type: 'int', values: candidates.map(() => DEMO_MARK) },
  ]);
  const cvTitles = ['CV Backend Developer', 'CV Frontend Developer', 'CV Kế toán', 'CV Marketing', 'CV Nhân sự', 'CV Kinh doanh', 'CV Data Analyst', 'CV Thiết kế đồ họa', 'CV Tester', 'CV Quản lý dự án'];
  const cvRows: { candidateId: number; title: string; sample: number; isDefault: boolean }[] = [];
  for (const c of candidates) {
    const n = r.chance(0.3) ? 2 : 1;
    for (let k = 0; k < n; k++) cvRows.push({ candidateId: c.id, title: r.pick(cvTitles), sample: r.int(1, SAMPLE_CVS), isDefault: k === 0 });
  }
  const cvInserted = await bulkInsert(
    ds,
    'cvs',
    [
      { name: 'candidate_id', type: 'int', values: cvRows.map((c) => c.candidateId) },
      { name: 'title', type: 'text', values: cvRows.map((c) => c.title) },
      { name: 'file_key', type: 'text', values: cvRows.map((c) => `cv/demo/sample-${c.sample}.pdf`) },
      { name: 'file_name', type: 'text', values: cvRows.map((c) => `${toSlug(c.title)}.pdf`) },
      { name: 'file_size', type: 'int', values: cvRows.map(() => 900) },
      { name: 'is_default', type: 'bool', values: cvRows.map((c) => c.isDefault) },
      { name: 'created_by', type: 'int', values: cvRows.map(() => DEMO_MARK) },
    ],
    'id, candidate_id, title, file_key, file_name, is_default',
  );
  const defaultCv = new Map<number, (typeof cvInserted)[number]>();
  for (const cv of cvInserted) if (cv.is_default) defaultCv.set(cv.candidate_id as number, cv);

  // ---------- Công ty ----------
  log('Công ty…');
  const companies = employerIds.map((ownerId, i) => {
    const n = i + 1;
    const nm = `Công ty ${r.pick(COMPANY_TYPES)} ${r.pick(COMPANY_NAMES)} ${n}`;
    const status = n <= 190 ? 'VERIFIED' : n <= 197 ? 'PENDING' : 'REJECTED';
    return {
      ownerId,
      tax: `02${String(n).padStart(8, '0')}`,
      name: nm,
      slug: `${toSlug(nm)}`,
      size: r.pick(['1-9', '10-49', '50-199', '200-499', '500-999', '1000+']),
      status,
      reason: status === 'REJECTED' ? 'Thông tin mã số thuế không khớp với giấy phép kinh doanh' : null,
    };
  });
  const companyRows = await bulkInsert(
    ds,
    'companies',
    [
      { name: 'tax_code', type: 'text', values: companies.map((c) => c.tax) },
      { name: 'name', type: 'text', values: companies.map((c) => c.name) },
      { name: 'slug', type: 'text', values: companies.map((c) => c.slug) },
      { name: 'size', type: 'text', values: companies.map((c) => c.size) },
      { name: 'website', type: 'text', values: companies.map((c) => `https://${c.slug}.vn`) },
      { name: 'email', type: 'text', values: companies.map((c) => `tuyendung@${c.slug}.vn`) },
      { name: 'phone', type: 'text', values: companies.map(() => `02${String(r.int(0, 99_999_999)).padStart(8, '0')}`) },
      {
        name: 'description',
        type: 'text',
        values: companies.map(
          (c) =>
            `<p><strong>${c.name}</strong> là doanh nghiệp hoạt động trong nhiều lĩnh vực, với đội ngũ trẻ trung, năng động.</p><ul><li>Môi trường làm việc chuyên nghiệp</li><li>Lộ trình thăng tiến rõ ràng</li><li>Đào tạo nội bộ thường xuyên</li></ul>`,
        ),
      },
      { name: 'verify_status', type: 'text', values: companies.map((c) => c.status) },
      { name: 'reject_reason', type: 'text', values: companies.map((c) => c.reason) },
      { name: 'verified_at', type: 'timestamptz', values: companies.map((c) => (c.status === 'VERIFIED' ? new Date() : null)) },
      { name: 'created_by', type: 'int', values: companies.map(() => DEMO_MARK) },
    ],
    'id',
  );
  const companyIds = companyRows.map((c) => c.id as number);
  await bulkInsert(ds, 'company_members', [
    { name: 'company_id', type: 'int', values: companyIds },
    { name: 'user_id', type: 'int', values: companies.map((c) => c.ownerId) },
    { name: 'role', type: 'text', values: companyIds.map(() => 'OWNER') },
  ]);
  const addr: { companyId: number; provinceId: number; wardId: number; detail: string }[] = [];
  for (const id of companyIds) {
    const n = r.chance(0.6) ? 1 : r.int(2, 3);
    for (let k = 0; k < n; k++) addr.push({ companyId: id, ...pickPlace(), detail: `Tầng ${r.int(1, 20)}, số ${r.int(1, 300)} ${r.pick(STREETS)}` });
  }
  await bulkInsert(ds, 'company_addresses', [
    { name: 'company_id', type: 'int', values: addr.map((a) => a.companyId) },
    { name: 'province_id', type: 'int', values: addr.map((a) => a.provinceId) },
    { name: 'ward_id', type: 'int', values: addr.map((a) => a.wardId) },
    { name: 'address_detail', type: 'text', values: addr.map((a) => a.detail) },
  ]);

  // ---------- Tin tuyển dụng ----------
  log('Tin tuyển dụng…');
  const childByName = new Map(children.map((c) => [c.name as string, c.id as number]));
  const titlePool = Object.entries(JOB_TITLES).flatMap(([cat, titles]) => titles.map((t) => ({ title: t, categoryId: childByName.get(cat)! })));
  const statusPlan: [string, number][] = [['PUBLISHED', 2550], ['DRAFT', 100], ['PENDING', 120], ['REJECTED', 50], ['CLOSED', 100], ['EXPIRED', 80]];
  const statuses = statusPlan.flatMap(([s, n]) => Array<string>(n).fill(s));
  const verifiedCompanyIds = companyIds.slice(0, 190);
  const jobs = statuses.map((status, i) => {
    // 5 công ty của tài khoản demo ntd1..ntd5 có nhiều tin hơn để dễ trình diễn
    const companyId = i < 100 ? verifiedCompanyIds[i % 5] : r.pick(verifiedCompanyIds);
    const t = r.pick(titlePool);
    const negotiable = r.chance(0.1);
    const min = r.int(5, 40) * 1_000_000;
    const due =
      status === 'EXPIRED' ? addDays(today, -r.int(1, 30)) : status === 'CLOSED' ? addDays(today, r.int(5, 30)) : addDays(today, r.int(3, 60));
    const published = ['PUBLISHED', 'CLOSED', 'EXPIRED'].includes(status) ? new Date(Date.now() - r.int(1, 30 * 24) * 3600_000) : null;
    return {
      companyId,
      categoryId: t.categoryId,
      title: t.title,
      slug: `${toSlug(t.title)}-tmp${i}`,
      status,
      negotiable,
      min: negotiable ? null : min,
      max: negotiable ? null : min + r.int(3, 20) * 1_000_000,
      level: r.pick(['INTERN', 'FRESHER', 'JUNIOR', 'JUNIOR', 'MIDDLE', 'MIDDLE', 'SENIOR', 'LEADER', 'MANAGER']),
      exp: r.int(0, 8),
      qty: r.int(1, 10),
      workType: r.pick(['FULL_TIME', 'FULL_TIME', 'FULL_TIME', 'PART_TIME', 'REMOTE', 'HYBRID', 'FREELANCE']),
      due,
      published,
      reason: status === 'REJECTED' ? 'Mô tả công việc chưa đủ chi tiết, vui lòng bổ sung' : null,
    };
  });
  const ownerOf = new Map(companies.map((c, i) => [companyIds[i], c.ownerId]));
  const jobRows = await bulkInsert(
    ds,
    'jobs',
    [
      { name: 'company_id', type: 'int', values: jobs.map((j) => j.companyId) },
      { name: 'category_id', type: 'int', values: jobs.map((j) => j.categoryId) },
      { name: 'title', type: 'text', values: jobs.map((j) => j.title) },
      { name: 'slug', type: 'text', values: jobs.map((j) => j.slug) },
      {
        name: 'description',
        type: 'text',
        values: jobs.map(
          (j) =>
            `<p>Chúng tôi đang tìm kiếm <strong>${j.title}</strong> để cùng phát triển sản phẩm và mở rộng thị trường.</p><ul><li>Thực hiện các công việc chuyên môn theo vị trí ${j.title}</li><li>Phối hợp với các phòng ban liên quan</li><li>Báo cáo kết quả công việc định kỳ cho quản lý</li></ul>`,
        ),
      },
      { name: 'requirement', type: 'text', values: jobs.map((j) => `<ul><li>Tối thiểu ${j.exp} năm kinh nghiệm ở vị trí tương đương</li><li>Kỹ năng giao tiếp và làm việc nhóm tốt</li><li>Chủ động, trách nhiệm trong công việc</li></ul>`) },
      { name: 'benefit', type: 'text', values: jobs.map(() => '<ul><li>Lương tháng 13, thưởng theo hiệu quả</li><li>Bảo hiểm đầy đủ theo luật</li><li>Du lịch hàng năm, khám sức khỏe định kỳ</li></ul>') },
      { name: 'level', type: 'text', values: jobs.map((j) => j.level) },
      { name: 'experience_min', type: 'smallint', values: jobs.map((j) => j.exp) },
      { name: 'quantity', type: 'smallint', values: jobs.map((j) => j.qty) },
      { name: 'salary_min', type: 'int', values: jobs.map((j) => j.min) },
      { name: 'salary_max', type: 'int', values: jobs.map((j) => j.max) },
      { name: 'salary_negotiable', type: 'bool', values: jobs.map((j) => j.negotiable) },
      { name: 'work_type', type: 'text', values: jobs.map((j) => j.workType) },
      { name: 'qualification', type: 'text', values: jobs.map(() => r.pick(QUALIFICATIONS)) },
      { name: 'working_time', type: 'text', values: jobs.map(() => r.pick(WORKING_TIMES)) },
      { name: 'due_date', type: 'date', values: jobs.map((j) => j.due) },
      { name: 'status', type: 'text', values: jobs.map((j) => j.status) },
      { name: 'reject_reason', type: 'text', values: jobs.map((j) => j.reason) },
      { name: 'published_at', type: 'timestamptz', values: jobs.map((j) => j.published) },
      { name: 'view_count', type: 'int', values: jobs.map((j) => (j.published ? r.int(0, 2000) : 0)) },
      // Ngày tạo: trước ngày đăng 1 ngày; tin chưa đăng rải trong 90 ngày (dashboard admin có hình)
      { name: 'created_at', type: 'timestamptz', values: jobs.map((j, i) => (j.published ? new Date(j.published.getTime() - 86_400_000) : spreadDate(i))) },
      { name: 'created_by', type: 'int', values: jobs.map((j) => ownerOf.get(j.companyId)!) },
    ],
    'id, company_id, status',
    1000,
  );
  // created_by của tin là NTD (để thông báo đúng người); slug cuối = tieu-de-<id>
  await ds.query(`UPDATE jobs SET slug = regexp_replace(slug, '-tmp[0-9]+$', '') || '-' || id WHERE slug ~ '-tmp[0-9]+$'`);
  await ds.query(`
    INSERT INTO job_locations (job_id, province_id, ward_id, address)
    SELECT j.id, a.province_id, a.ward_id, a.address_detail
    FROM jobs j
    CROSS JOIN LATERAL (
      SELECT * FROM company_addresses ca WHERE ca.company_id = j.company_id ORDER BY ca.id
      LIMIT CASE WHEN j.id % 5 = 0 THEN 2 ELSE 1 END
    ) a
    WHERE j.company_id = ANY($1)`, [companyIds]);
  await ds.query(`
    INSERT INTO job_skills (job_id, skill_id)
    SELECT j.id, s.id FROM jobs j
    CROSS JOIN LATERAL (SELECT id FROM skills WHERE created_by = ${DEMO_MARK} ORDER BY md5(id::text || j.id::text) LIMIT 3) s
    WHERE j.company_id = ANY($1)`, [companyIds]);

  // ---------- Hồ sơ ứng tuyển (có lịch sử hợp lệ theo máy trạng thái) ----------
  log('Hồ sơ ứng tuyển…');
  const openJobs = jobRows.filter((j) => ['PUBLISHED', 'CLOSED', 'EXPIRED'].includes(j.status as string)) as { id: number; company_id: number }[];
  /** Đường đi trạng thái: bắt đầu APPLIED, đi tiến từng bước, có thể kết thúc bằng REJECTED/WITHDRAWN. */
  const FORWARD = [A.APPLIED, A.VIEWED, A.SHORTLISTED, A.INTERVIEW, A.OFFERED, A.HIRED];
  const randomPath = (): A[] => {
    const x = r.next();
    if (x < 0.4) return [A.APPLIED];
    if (x < 0.6) return FORWARD.slice(0, 2);
    if (x < 0.7) return FORWARD.slice(0, 3);
    if (x < 0.78) return FORWARD.slice(0, 4);
    if (x < 0.82) return FORWARD.slice(0, 5);
    if (x < 0.85) return FORWARD;
    if (x < 0.95) return [...FORWARD.slice(0, r.int(1, 5)), A.REJECTED];
    return [...FORWARD.slice(0, r.int(1, 4)), A.WITHDRAWN];
  };
  const apps: { jobId: number; candidateId: number; cv: (typeof cvInserted)[number]; path: A[]; at: number }[] = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    const x = r.next();
    const n = x < 0.2 ? 0 : x < 0.45 ? 1 : x < 0.65 ? 2 : x < 0.9 ? r.int(3, 5) : r.int(6, 10);
    for (let k = 0; k < n; k++) {
      const job = r.pick(openJobs);
      const key = `${job.id}:${c.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      apps.push({ jobId: job.id, candidateId: c.id, cv: defaultCv.get(c.id)!, path: randomPath(), at: Date.now() - r.int(1, 90 * 24) * 3600_000 });
    }
  }
  await bulkInsert(ds, 'applications', [
    { name: 'job_id', type: 'int', values: apps.map((a) => a.jobId) },
    { name: 'candidate_id', type: 'int', values: apps.map((a) => a.candidateId) },
    { name: 'cv_id', type: 'int', values: apps.map((a) => a.cv.id) },
    { name: 'cv_file_key_snapshot', type: 'text', values: apps.map((a) => (a.cv.file_key as string).replace('cv/demo/', 'cv-snapshot/demo/')) },
    { name: 'cv_file_name', type: 'text', values: apps.map((a) => a.cv.file_name) },
    { name: 'cv_title', type: 'text', values: apps.map((a) => a.cv.title) },
    { name: 'cover_letter', type: 'text', values: apps.map(() => 'Tôi rất mong muốn được làm việc tại Quý công ty.') },
    { name: 'status', type: 'text', values: apps.map((a) => a.path.at(-1)) },
    { name: 'viewed_at', type: 'timestamptz', values: apps.map((a) => (a.path.length > 1 ? new Date(a.at + 3600_000) : null)) },
    { name: 'created_at', type: 'timestamptz', values: apps.map((a) => new Date(a.at)) },
    { name: 'created_by', type: 'int', values: apps.map(() => DEMO_MARK) },
  ]);
  const idRows: { id: number; job_id: number; candidate_id: number }[] = await ds.query(
    `SELECT id, job_id, candidate_id FROM applications WHERE created_by = ${DEMO_MARK}`,
  );
  const appId = new Map(idRows.map((x) => [`${x.job_id}:${x.candidate_id}`, x.id]));
  const hist: { appId: number; from: A | null; to: A; at: Date }[] = [];
  for (const a of apps) {
    const id = appId.get(`${a.jobId}:${a.candidateId}`)!;
    a.path.forEach((to, k) => hist.push({ appId: id, from: k === 0 ? null : a.path[k - 1], to, at: new Date(a.at + k * 6 * 3600_000) }));
  }
  await bulkInsert(ds, 'application_status_history', [
    { name: 'application_id', type: 'int', values: hist.map((h) => h.appId) },
    { name: 'from_status', type: 'text', values: hist.map((h) => h.from) },
    { name: 'to_status', type: 'text', values: hist.map((h) => h.to) },
    { name: 'created_at', type: 'timestamptz', values: hist.map((h) => h.at) },
  ]);

  // ---------- Lớp 2: đánh giá, theo dõi, phỏng vấn, CV online ----------
  log('Đánh giá, theo dõi, phỏng vấn, CV online…');
  await seedLayer2(ds, r, {
    uploadDir: opts.uploadDir,
    candidates,
    verifiedCompanyIds,
    uv1: candidates[0],
  });

  // ---------- Việc đã lưu & thông báo cho tài khoản demo ----------
  const demoCandidates = candidates.slice(0, 5).map((c) => c.id);
  const published = jobRows.filter((j) => j.status === 'PUBLISHED').map((j) => j.id as number);
  for (const cid of demoCandidates) {
    for (let k = 0; k < 5; k++) {
      await ds.query(`INSERT INTO saved_jobs (candidate_id, job_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [cid, r.pick(published)]);
    }
  }
  await ds.query(`
    INSERT INTO notifications (user_id, type, title, body, link, data, created_at)
    SELECT a.candidate_id, 'APPLICATION_STATUS', 'Cập nhật trạng thái hồ sơ', 'Vị trí "' || j.title || '" — trạng thái: ' || a.status,
           '/ung-vien/viec-da-ung-tuyen/' || a.id, jsonb_build_object('applicationId', a.id), a.created_at + interval '1 hour'
    FROM applications a JOIN jobs j ON j.id = a.job_id
    WHERE a.candidate_id = ANY($1) AND a.status <> 'APPLIED'`, [demoCandidates]);
  await ds.query(`
    INSERT INTO notifications (user_id, type, title, body, link, data, created_at)
    SELECT m.user_id, 'APPLICATION_NEW', 'Có hồ sơ ứng tuyển mới', u.full_name || ' vừa ứng tuyển "' || j.title || '"',
           '/nha-tuyen-dung/ho-so/' || a.id, jsonb_build_object('applicationId', a.id), a.created_at
    FROM applications a JOIN jobs j ON j.id = a.job_id JOIN company_members m ON m.company_id = j.company_id
    JOIN users u ON u.id = a.candidate_id
    WHERE m.user_id = ANY($1) AND a.created_at > now() - interval '3 days'`, [employerIds.slice(0, 5)]);

  await ds.query('ANALYZE');
  log(`Xong: ${users.length} tài khoản, ${companies.length} công ty, ${jobs.length} tin, ${apps.length} hồ sơ.`);
  return { users: users.length, companies: companies.length, jobs: jobs.length, applications: apps.length };
}
