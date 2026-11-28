import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { DataSource } from 'typeorm';
import { bulkInsert, DEMO_MARK, type prng } from './demo.seed.js';
import { simplePdf } from './simple-pdf.js';

type Rng = ReturnType<typeof prng>;
type Candidate = { id: number; full_name: string; email: string };

const REVIEW_TITLES = [
  'Môi trường làm việc thân thiện', 'Nơi tốt để học hỏi', 'Chế độ đãi ngộ ổn', 'Áp lực nhưng nhiều cơ hội',
  'Quản lý tận tâm', 'Công việc ổn định', 'Văn phòng đẹp, đồng nghiệp vui vẻ', 'Cần cải thiện quy trình',
  'Phù hợp cho người mới', 'Lương thưởng chưa tương xứng',
];
const PROS = [
  'Đồng nghiệp hòa đồng, sẵn sàng hỗ trợ khi gặp khó khăn.', 'Được đào tạo bài bản trong 3 tháng đầu.',
  'Lương trả đúng hạn, có tháng 13 và thưởng dự án.', 'Giờ giấc linh hoạt, có thể làm từ xa 2 ngày/tuần.',
  'Văn phòng hiện đại, gần trung tâm, có chỗ gửi xe.', 'Sếp lắng nghe góp ý và ghi nhận đóng góp.',
  'Nhiều dự án lớn, học được công nghệ mới.', 'Bảo hiểm đầy đủ, khám sức khỏe định kỳ hằng năm.',
];
const CONS = [
  'Tăng lương chậm, mỗi năm chỉ xét một lần.', 'Đôi khi phải tăng ca vào cuối dự án.',
  'Quy trình phê duyệt còn nhiều bước, mất thời gian.', 'Ít hoạt động gắn kết đội nhóm.',
  'Chỗ ngồi hơi chật khi công ty tuyển thêm người.', 'Lộ trình thăng tiến chưa rõ ràng.',
  'Thiết bị làm việc đã cũ, cần nâng cấp.', 'Giao tiếp giữa các phòng ban chưa hiệu quả.',
];
/** Phân bố sao lệch về 3–5 như thực tế. */
const RATING_POOL = [1, 2, 3, 3, 4, 4, 4, 4, 5, 5, 5];

/** Nội dung CV online mẫu của uv1 (khớp CvBuilderDataDto). */
export function demoBuilderData(c: Candidate) {
  return {
    personal: { fullName: c.full_name, title: 'Lập trình viên Fullstack', email: c.email, phone: '0912345678', address: 'Cầu Giấy, Hà Nội' },
    objective: 'Phát triển thành kỹ sư phần mềm vững vàng, đóng góp vào các sản phẩm phục vụ hàng triệu người dùng.',
    experiences: [
      { company: 'Công ty Phần mềm Sao Việt', position: 'Lập trình viên NodeJS', startDate: '2024-03', endDate: null, description: 'Xây dựng API cho hệ thống quản lý bán hàng, tối ưu truy vấn PostgreSQL.' },
      { company: 'Công ty Công nghệ Ánh Dương', position: 'Thực tập sinh Frontend', startDate: '2023-06', endDate: '2024-02', description: 'Phát triển giao diện React, viết test với Vitest.' },
    ],
    educations: [{ school: 'Đại học Thăng Long', major: 'Khoa học máy tính', startDate: '2020-09', endDate: '2024-06' }],
    skills: [
      { name: 'NestJS', level: 4 }, { name: 'React', level: 4 }, { name: 'PostgreSQL', level: 3 }, { name: 'Tiếng Anh', level: 3 },
    ],
    projects: [{ name: 'JobNPH', role: 'Fullstack', startDate: '2026-09', description: 'Nền tảng tuyển dụng: tìm việc, ứng tuyển, quản lý hồ sơ, thông báo realtime.' }],
  };
}

export async function seedLayer2(
  ds: DataSource,
  r: Rng,
  ctx: { uploadDir: string; candidates: Candidate[]; verifiedCompanyIds: number[]; uv1: Candidate },
) {
  const { candidates, verifiedCompanyIds } = ctx;

  // ---------- Đánh giá: mỗi công ty đã xác minh 0–15 bài, tác giả khác nhau ----------
  const reviews: { companyId: number; candidateId: number; rating: number; anonymous: boolean; hidden: boolean; at: Date }[] = [];
  for (const companyId of verifiedCompanyIds) {
    const n = r.int(0, 15);
    const authors = new Set<number>();
    for (let k = 0; k < n; k++) {
      const c = r.pick(candidates);
      if (authors.has(c.id)) continue;
      authors.add(c.id);
      reviews.push({
        companyId,
        candidateId: c.id,
        rating: r.pick(RATING_POOL),
        anonymous: r.chance(0.25),
        hidden: r.chance(0.03),
        at: new Date(Date.now() - r.int(1, 90 * 24) * 3600_000),
      });
    }
  }
  await bulkInsert(ds, 'company_reviews', [
    { name: 'company_id', type: 'int', values: reviews.map((x) => x.companyId) },
    { name: 'candidate_id', type: 'int', values: reviews.map((x) => x.candidateId) },
    { name: 'rating', type: 'smallint', values: reviews.map((x) => x.rating) },
    { name: 'title', type: 'text', values: reviews.map(() => r.pick(REVIEW_TITLES)) },
    { name: 'pros', type: 'text', values: reviews.map(() => r.pick(PROS)) },
    { name: 'cons', type: 'text', values: reviews.map(() => r.pick(CONS)) },
    { name: 'is_anonymous', type: 'boolean', values: reviews.map((x) => x.anonymous) },
    { name: 'is_hidden', type: 'boolean', values: reviews.map((x) => x.hidden) },
    { name: 'hidden_reason', type: 'text', values: reviews.map((x) => (x.hidden ? 'Nội dung quảng cáo, không liên quan' : null)) },
    { name: 'created_at', type: 'timestamptz', values: reviews.map((x) => x.at) },
    { name: 'created_by', type: 'int', values: reviews.map((x) => x.candidateId) },
  ]);
  // Điểm công ty = đúng công thức ReviewsService.recalc (chỉ bài chưa ẩn, làm tròn 1 chữ số)
  await ds.query(
    `UPDATE companies c SET rating_avg = coalesce(x.av, 0), rating_count = coalesce(x.cnt, 0)
     FROM (SELECT id FROM companies WHERE id = ANY($1)) t
     LEFT JOIN LATERAL (SELECT round(avg(rating)::numeric, 1) AS av, count(*)::int AS cnt FROM company_reviews r
                        WHERE r.company_id = t.id AND NOT r.is_hidden AND r.deleted_at IS NULL) x ON true
     WHERE c.id = t.id`,
    [verifiedCompanyIds],
  );

  // ---------- Theo dõi: ~3000 cặp (ứng viên, công ty) không trùng; uv1 theo dõi 5 công ty demo ----------
  const pairs = new Set<string>();
  for (const companyId of verifiedCompanyIds.slice(0, 5)) pairs.add(`${ctx.uv1.id}:${companyId}`);
  while (pairs.size < 3000) pairs.add(`${r.pick(candidates).id}:${r.pick(verifiedCompanyIds)}`);
  const follows = [...pairs].map((p) => p.split(':').map(Number));
  await bulkInsert(ds, 'company_follows', [
    { name: 'candidate_id', type: 'int', values: follows.map((f) => f[0]) },
    { name: 'company_id', type: 'int', values: follows.map((f) => f[1]) },
  ]);

  // ---------- Phỏng vấn: mỗi hồ sơ đang ở "Phỏng vấn" có 1 lịch (một nửa đã qua, một nửa sắp tới) ----------
  const inInterview: { id: number; created_at: Date; company_id: number }[] = await ds.query(
    `SELECT a.id, a.created_at, j.company_id FROM applications a JOIN jobs j ON j.id = a.job_id
     WHERE a.created_by = ${DEMO_MARK} AND a.status = 'INTERVIEW' ORDER BY a.id`,
  );
  const demoCompanies = new Set(verifiedCompanyIds.slice(0, 5));
  const futureFor = new Set<number>(); // đảm bảo mỗi công ty demo có ≥ 1 lịch sắp tới
  const interviews = inInterview.map((a) => {
    const mustFuture = demoCompanies.has(a.company_id) && !futureFor.has(a.company_id);
    const future = mustFuture || r.chance(0.5);
    if (future) futureFor.add(a.company_id);
    const day = future ? new Date(Date.now() + r.int(1, 14) * 86_400_000) : new Date(a.created_at.getTime() + r.int(1, 3) * 86_400_000);
    day.setUTCHours(r.int(1, 9), r.pick([0, 30]), 0, 0); // 8:00–16:30 giờ VN
    const online = r.chance(0.5);
    return {
      applicationId: a.id,
      at: day,
      mode: online ? 'ONLINE' : 'ONSITE',
      where: online ? 'https://meet.google.com/jobnph-demo' : 'Phòng họp tầng 3, trụ sở công ty',
    };
  });
  await bulkInsert(ds, 'interviews', [
    { name: 'application_id', type: 'int', values: interviews.map((x) => x.applicationId) },
    { name: 'scheduled_at', type: 'timestamptz', values: interviews.map((x) => x.at) },
    { name: 'duration_minutes', type: 'int', values: interviews.map(() => r.pick([30, 45, 60, 90])) },
    { name: 'mode', type: 'text', values: interviews.map((x) => x.mode) },
    { name: 'location_or_link', type: 'text', values: interviews.map((x) => x.where) },
    { name: 'note', type: 'text', values: interviews.map(() => 'Vui lòng có mặt trước 10 phút và mang theo CV.') },
    { name: 'created_by', type: 'int', values: interviews.map(() => DEMO_MARK) },
  ]);

  // ---------- CV online của uv1 ----------
  const root = resolve(ctx.uploadDir);
  await mkdir(join(root, 'cv/demo'), { recursive: true });
  const data = demoBuilderData(ctx.uv1);
  await writeFile(
    join(root, 'cv/demo/builder-uv1.pdf'),
    simplePdf(['CV tao online - JobNPH', `Ho ten: ${ctx.uv1.email}`, 'Lap trinh vien Fullstack', 'Kinh nghiem: NodeJS, React, PostgreSQL']),
  );
  await ds.query(
    `INSERT INTO cvs (candidate_id, title, type, file_key, file_name, file_size, builder_data, template, is_default, created_by)
     VALUES ($1, 'CV Fullstack (tạo online)', 'BUILDER', 'cv/demo/builder-uv1.pdf', 'CV Fullstack (tạo online).pdf', 1024, $2, 'modern', false, ${DEMO_MARK})`,
    [ctx.uv1.id, JSON.stringify(data)],
  );

  return { reviews: reviews.length, follows: follows.length, interviews: interviews.length };
}
