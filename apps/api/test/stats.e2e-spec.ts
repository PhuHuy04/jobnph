import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { addDays, vnToday } from '../src/common/utils/vn-date.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { pdfBuffer } from './utils/fixtures.js';
import { createCategory, jobBody, publishedJob, verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

const STATUSES = ['APPLIED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN'];

describe('Thống kê dashboard (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let emp2: LoggedIn;
  let itId: number;
  let itChildId: number;
  let accId: number;
  const http = () => request(app.getHttpServer());
  const applyTo = async (jobId: number) => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    const cv = await http().post('/api/v1/cvs').set(bearer(c.accessToken)).field('title', 'CV').attach('file', pdfBuffer(), 'cv.pdf');
    const a = await http().post('/api/v1/applications').set(bearer(c.accessToken)).send({ jobId, cvId: cv.body.id });
    return a.body.id as number;
  };
  const setCreated = (table: string, id: number, iso: string) => ds.query(`UPDATE ${table} SET created_at = $2 WHERE id = $1`, [id, iso]);

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    admin = await registerAndLogin(app, UserRole.ADMIN);
    ({ emp } = await verifiedEmployer(app, admin));
    ({ emp: emp2 } = await verifiedEmployer(app, admin));
    itId = (await createCategory(app, admin, 'CNTT')).id;
    itChildId = (await createCategory(app, admin, 'Lập trình web', itId)).id;
    accId = (await createCategory(app, admin, 'Kế toán')).id;
  });
  afterAll(async () => {
    await app.close();
  });

  it('NTD: số tin mở, lượt xem, hồ sơ theo trạng thái (đủ 8 khóa), top tin; chỉ tính công ty mình', async () => {
    const j1 = await publishedJob(app, emp, admin, jobBody(itChildId, { title: 'Tin tuyển dụng A' }));
    const j2 = await publishedJob(app, emp, admin, jobBody(accId, { title: 'Tin tuyển dụng B' }));
    await publishedJob(app, emp2, admin, jobBody(accId, { title: 'Tin công ty khác' }));
    await ds.query(`UPDATE jobs SET view_count = CASE id WHEN $1 THEN 100 WHEN $2 THEN 20 ELSE 999 END`, [j1.id, j2.id]);
    const a1 = await applyTo(j1.id);
    await applyTo(j1.id);
    await applyTo(j2.id);
    await http().get(`/api/v1/employer/applications/${a1}`).set(bearer(emp.accessToken)); // → VIEWED

    const res = await http().get('/api/v1/employer/stats?days=7').set(bearer(emp.accessToken));
    expect(res.status).toBe(200);
    expect(res.body.openJobs).toBe(2);
    expect(res.body.totalViews).toBe(120);
    expect(Object.keys(res.body.applicationsByStatus).sort()).toEqual([...STATUSES].sort());
    expect(res.body.applicationsByStatus).toMatchObject({ APPLIED: 2, VIEWED: 1, HIRED: 0 });
    expect(res.body.topJobs[0]).toEqual({ id: j1.id, title: 'Tin tuyển dụng A', applicationCount: 2, viewCount: 100 });
    expect(res.body.topJobs).toHaveLength(2);
    expect(res.body.applicationsPerDay).toHaveLength(7);
    expect(res.body.applicationsPerDay.at(-1)).toEqual({ date: vnToday(), count: 3 });
  });

  it('hồ sơ lúc 23:30 giờ VN được tính vào đúng ngày VN (không phải ngày UTC); ngày trống = 0; đủ 30 phần tử', async () => {
    const job = await publishedJob(app, emp, admin, jobBody(accId, { title: 'Tin kiểm tra múi giờ' }));
    const yesterday = addDays(vnToday(), -1);
    // 23:30 hôm qua giờ VN = 16:30 UTC hôm qua
    const late = await applyTo(job.id);
    await setCreated('applications', late, `${yesterday}T16:30:00Z`);
    // 00:30 hôm qua giờ VN = 17:30 UTC hôm KIA → vẫn là "hôm qua" theo giờ VN
    const early = await applyTo(job.id);
    await setCreated('applications', early, `${addDays(yesterday, -1)}T17:30:00Z`);

    const res = await http().get('/api/v1/employer/stats').set(bearer(emp.accessToken));
    const days = res.body.applicationsPerDay as { date: string; count: number }[];
    expect(days).toHaveLength(30);
    expect(days[0].date).toBe(addDays(vnToday(), -29));
    expect(days.find((d) => d.date === yesterday)?.count).toBe(2);
    expect(days.find((d) => d.date === addDays(yesterday, -1))?.count).toBe(0);
    expect(days.filter((d) => d.count === 0).length).toBeGreaterThan(20);
  });

  it('days=10 → 400; ứng viên gọi → 403; NTD chưa có công ty → mọi số 0', async () => {
    const bad = await http().get('/api/v1/employer/stats?days=10').set(bearer(emp.accessToken));
    expect(bad.status).toBe(400);
    expect(JSON.stringify(bad.body)).toContain('Khoảng thời gian chỉ nhận 7, 30 hoặc 90 ngày');
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    expect((await http().get('/api/v1/employer/stats').set(bearer(c.accessToken))).status).toBe(403);
    const fresh = await registerAndLogin(app, UserRole.EMPLOYER);
    const empty = await http().get('/api/v1/employer/stats?days=90').set(bearer(fresh.accessToken));
    expect(empty.status).toBe(200);
    expect(empty.body).toMatchObject({ openJobs: 0, totalViews: 0, topJobs: [] });
    expect(empty.body.applicationsPerDay).toHaveLength(90);
    expect(Object.values(empty.body.applicationsByStatus).every((n) => n === 0)).toBe(true);
  });

  it('admin: tổng, chờ duyệt, theo ngày, top ngành gộp ngành con vào ngành cha; NTD gọi → 403', async () => {
    const pendingEmp = await registerAndLogin(app, UserRole.EMPLOYER);
    const pc = await http().post('/api/v1/companies').set(bearer(pendingEmp.accessToken))
      .send({ taxCode: '0188888888', name: 'Công ty chờ duyệt', addresses: [{ provinceId: 1, addressDetail: 'Số 1 Phố Huế' }] });
    expect(pc.status, JSON.stringify(pc.body)).toBe(201);
    const draft = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send(jobBody(accId));
    await http().post(`/api/v1/employer/jobs/${draft.body.id}/submit`).set(bearer(emp.accessToken));

    const res = await http().get('/api/v1/admin/stats?days=7').set(bearer(admin.accessToken));
    expect(res.status).toBe(200);
    const [truth] = await ds.query(`SELECT
      (SELECT count(*)::int FROM users WHERE deleted_at IS NULL) AS users,
      (SELECT count(*)::int FROM applications) AS applications,
      (SELECT count(*)::int FROM companies WHERE verify_status='VERIFIED') AS verified`);
    expect(res.body.totals).toMatchObject({ users: truth.users, applications: truth.applications, verifiedCompanies: truth.verified, companies: truth.verified + 1 });
    expect(res.body.pending).toEqual({ companies: 1, jobs: 1 });
    for (const k of ['newUsersPerDay', 'newJobsPerDay', 'applicationsPerDay']) expect(res.body[k]).toHaveLength(7);
    expect(res.body.newUsersPerDay.at(-1).count).toBe(truth.users);
    // CNTT có 1 tin (ở ngành con "Lập trình web"), Kế toán có nhiều hơn → Kế toán đứng đầu, CNTT gộp được tin ngành con
    const top = res.body.topCategories as { id: number; name: string; jobCount: number }[];
    expect(top[0]).toMatchObject({ id: accId, name: 'Kế toán' });
    expect(top.find((t) => t.id === itId)).toEqual({ id: itId, name: 'CNTT', jobCount: 1 });
    expect(top.find((t) => t.id === itChildId)).toBeUndefined();
    expect((await http().get('/api/v1/admin/stats').set(bearer(emp.accessToken))).status).toBe(403);
  });
});
