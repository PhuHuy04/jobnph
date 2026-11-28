/**
 * HỢP ĐỒNG FE ↔ BE: mỗi endpoint GET mà frontend dùng được gọi trên API thật,
 * rồi `schema.parse(body)` bằng ĐÚNG schema mà FE dùng để suy ra kiểu dữ liệu.
 * Backend đổi tên/xóa field, đổi kiểu, đổi null → test đỏ ngay, trước khi người dùng gặp lỗi.
 *
 * Chạy: (API đang chạy + đã seed:demo)  npm run test:contract -w apps/web
 *       đổi địa chỉ API bằng CONTRACT_API=http://localhost:3100/api/v1
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AdminUser } from '@/api/schemas/admin';
import { ApplicantsPage, EmployerApplicationDetail, EmployerInterviews, MyApplication, MyApplicationDetail, MyInterviews, SavedJob } from '@/api/schemas/applications';
import { AuthUser, LoginResponse } from '@/api/schemas/auth';
import { CandidateProfile, Cv, CvDetail } from '@/api/schemas/candidate';
import { Category, Province, Skill, Ward } from '@/api/schemas/catalog';
import { ApiErrorBody, paginated } from '@/api/schemas/common';
import { AdminCompanyRow, CompanyCard, CompanyDetail, FollowedCompany, MyCompany } from '@/api/schemas/companies';
import { AdminJobRow, EmployerJobDetail, EmployerJobRow, JobCard, JobDetail } from '@/api/schemas/jobs';
import { Notification, UnreadCount } from '@/api/schemas/notifications';
import { AdminReviewRow, MyReviewResponse, PublicReviewsPage } from '@/api/schemas/reviews';
import { AdminStats, EmployerStats } from '@/api/schemas/stats';
import { cvBuilderSchema } from '@/features/candidate/cv-builder/schema';

const API = process.env.CONTRACT_API ?? 'http://localhost:3000/api/v1';
const PASSWORD = process.env.CONTRACT_PASSWORD ?? 'Demo@123';
const tokens: Record<'uv' | 'ntd' | 'admin', string> = { uv: '', ntd: '', admin: '' };

async function get(path: string, who?: keyof typeof tokens) {
  const res = await fetch(API + path, { headers: who ? { authorization: `Bearer ${tokens[who]}` } : {} });
  const body = await res.json();
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}: ${JSON.stringify(body)}`);
  return body;
}
/** parse và in lỗi dễ đọc (đường dẫn field) nếu lệch */
function expectShape<T extends z.ZodType>(schema: T, body: unknown) {
  const r = schema.safeParse(body);
  if (!r.success) throw new Error(`Response lệch schema FE:\n${z.prettifyError(r.error)}`);
  return r.data as z.output<T>;
}

beforeAll(async () => {
  for (const [who, email] of [['uv', 'uv1@jobnph.local'], ['ntd', 'ntd1@jobnph.local'], ['admin', 'admin@jobnph.local']] as const) {
    const res = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD }) });
    const body = await res.json();
    expect(res.status, `đăng nhập ${email}`).toBe(200);
    tokens[who] = expectShape(LoginResponse, body).accessToken;
  }
});

describe('Công khai', () => {
  let job: z.output<typeof JobCard>;
  let companySlug: string;
  it('GET /locations/provinces khớp Province[]', async () => expectShape(z.array(Province).min(34), await get('/locations/provinces')));
  it('GET /locations/provinces/1/wards khớp Ward[]', async () => expectShape(z.array(Ward).min(1), await get('/locations/provinces/1/wards')));
  it('GET /categories khớp Category[] (cây 2 cấp)', async () => expectShape(z.array(Category).min(1), await get('/categories')));
  it('GET /skills khớp Skill[]', async () => expectShape(z.array(Skill), await get('/skills?q=a')));
  it('GET /jobs khớp paginated(JobCard)', async () => {
    const page = expectShape(paginated(JobCard), await get('/jobs?limit=5&q=ke%20toan'));
    expect(page.items.length).toBeGreaterThan(0);
    job = page.items[0];
  });
  it('GET /jobs/:slug khớp JobDetail', async () => expectShape(JobDetail, await get(`/jobs/${job.slug}`)));
  it('GET /jobs/:slug/related khớp JobCard[]', async () => expectShape(z.array(JobCard), await get(`/jobs/${job.slug}/related`)));
  it('GET /companies khớp paginated(CompanyCard)', async () => {
    companySlug = expectShape(paginated(CompanyCard), await get('/companies?limit=5')).items[0].slug;
  });
  it('GET /companies/:slug khớp CompanyDetail (có followerCount)', async () => expectShape(CompanyDetail, await get(`/companies/${companySlug}`)));
  it('GET /companies/:slug/reviews khớp PublicReviewsPage (có dữ liệu)', async () => {
    const page = expectShape(PublicReviewsPage, await get(`/companies/${companySlug}/reviews?sort=highest`));
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.summary.count).toBeGreaterThan(0);
    for (const r of page.items) expect(r).not.toHaveProperty('candidateId'); // không lộ người viết
  });
  it('Lỗi validation 400 khớp ApiErrorBody (có details)', async () => {
    const res = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    expect(res.status).toBe(400);
    const body = expectShape(ApiErrorBody, await res.json());
    expect(Array.isArray(body.details)).toBe(true);
  });
});

describe('Ứng viên', () => {
  it('GET /auth/me khớp AuthUser', async () => expectShape(AuthUser, await get('/auth/me', 'uv')));
  it('GET /candidates/me khớp CandidateProfile', async () => expectShape(CandidateProfile, await get('/candidates/me', 'uv')));
  it('GET /cvs khớp Cv[]', async () => expectShape(z.array(Cv).min(1), await get('/cvs', 'uv')));
  it('GET /applications/mine (+ chi tiết) khớp MyApplication / MyApplicationDetail', async () => {
    const page = expectShape(paginated(MyApplication), await get('/applications/mine?limit=5', 'uv'));
    expect(page.items.length).toBeGreaterThan(0);
    expectShape(MyApplicationDetail, await get(`/applications/mine/${page.items[0].id}`, 'uv'));
  });
  it('GET /applications/mine/job-ids khớp number[]', async () => expectShape(z.array(z.number().int()), await get('/applications/mine/job-ids', 'uv')));
  it('GET /saved-jobs khớp paginated(SavedJob)', async () => expectShape(paginated(SavedJob), await get('/saved-jobs', 'uv')));
  it('GET /saved-jobs/ids khớp number[]', async () => expectShape(z.array(z.number().int()), await get('/saved-jobs/ids', 'uv')));
  it('GET /notifications khớp paginated(Notification)', async () => expectShape(paginated(Notification), await get('/notifications', 'uv')));
  it('GET /notifications/unread-count khớp UnreadCount', async () => expectShape(UnreadCount, await get('/notifications/unread-count', 'uv')));
  it('GET /follows/mine (+ ids) khớp FollowedCompany / number[] (có dữ liệu)', async () => {
    const page = expectShape(paginated(FollowedCompany), await get('/follows/mine', 'uv'));
    expect(page.items.length).toBeGreaterThan(0);
    const ids = expectShape(z.array(z.number().int()), await get('/follows/mine/ids', 'uv'));
    expect(ids).toContain(page.items[0].id);
    expectShape(MyReviewResponse, await get(`/reviews/mine?companyId=${page.items[0].id}`, 'uv'));
  });
  it('GET /interviews/mine khớp MyInterviews', async () => expectShape(MyInterviews, await get('/interviews/mine', 'uv')));
  it('GET /cvs/:id của CV online khớp CvDetail và builderData qua được cvBuilderSchema', async () => {
    const cvs = expectShape(z.array(Cv), await get('/cvs', 'uv'));
    const builder = cvs.find((c) => c.type === 'BUILDER');
    expect(builder, 'uv1 có CV online từ seed').toBeTruthy();
    const detail = expectShape(CvDetail, await get(`/cvs/${builder!.id}`, 'uv'));
    expectShape(cvBuilderSchema, detail.builderData);
  });
});

describe('Nhà tuyển dụng', () => {
  it('GET /companies/mine khớp MyCompany', async () => expectShape(MyCompany, await get('/companies/mine', 'ntd')));
  it('GET /employer/jobs, /employer/jobs/:id, ứng viên theo tin, chi tiết hồ sơ khớp schema', async () => {
    const jobs = expectShape(paginated(EmployerJobRow), await get('/employer/jobs?status=PUBLISHED&limit=20', 'ntd'));
    const withApps = jobs.items.find((j) => j.applicationCount > 0) ?? jobs.items[0];
    expectShape(EmployerJobDetail, await get(`/employer/jobs/${withApps.id}`, 'ntd'));
    const applicants = expectShape(ApplicantsPage, await get(`/employer/jobs/${withApps.id}/applications`, 'ntd'));
    expect(applicants.items.length).toBeGreaterThan(0);
    expectShape(EmployerApplicationDetail, await get(`/employer/applications/${applicants.items[0].id}`, 'ntd'));
  });
  it('GET /employer/interviews khớp EmployerInterviews (có dữ liệu) + chi tiết hồ sơ có interviews', async () => {
    const list = expectShape(EmployerInterviews, await get('/employer/interviews', 'ntd'));
    expect(list.items.length).toBeGreaterThan(0);
    const detail = expectShape(EmployerApplicationDetail, await get(`/employer/applications/${list.items[0].application.id}`, 'ntd'));
    expect(detail.interviews.length).toBeGreaterThan(0);
  });
  it('GET /employer/stats khớp EmployerStats (đủ ngày)', async () => {
    for (const d of [7, 30, 90]) expect(expectShape(EmployerStats, await get(`/employer/stats?days=${d}`, 'ntd')).applicationsPerDay).toHaveLength(d);
  });
  it('GET /notifications (NTD) khớp paginated(Notification)', async () => expectShape(paginated(Notification), await get('/notifications', 'ntd')));
});

describe('Admin', () => {
  it('GET /admin/users khớp paginated(AdminUser)', async () => expectShape(paginated(AdminUser), await get('/admin/users?limit=5', 'admin')));
  it('GET /admin/companies khớp paginated(AdminCompanyRow)', async () => {
    for (const status of ['PENDING', 'VERIFIED', 'REJECTED']) expectShape(paginated(AdminCompanyRow), await get(`/admin/companies?status=${status}&limit=5`, 'admin'));
  });
  it('GET /admin/jobs + /admin/jobs/:id khớp schema', async () => {
    const page = expectShape(paginated(AdminJobRow), await get('/admin/jobs?status=PENDING&limit=5', 'admin'));
    expect(page.items.length).toBeGreaterThan(0);
    expectShape(EmployerJobDetail, await get(`/admin/jobs/${page.items[0].id}`, 'admin'));
  });
  it('GET /admin/reviews khớp paginated(AdminReviewRow) cho cả 2 tab (có dữ liệu)', async () => {
    for (const hidden of ['false', 'true']) expect(expectShape(paginated(AdminReviewRow), await get(`/admin/reviews?hidden=${hidden}`, 'admin')).items.length).toBeGreaterThan(0);
  });
  it('GET /admin/stats khớp AdminStats', async () => {
    const s = expectShape(AdminStats, await get('/admin/stats?days=30', 'admin'));
    expect(s.topCategories.length).toBeGreaterThan(0);
  });
});
