import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { vnToday } from '../src/common/utils/vn-date.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { pdfBuffer } from './utils/fixtures.js';
import { createCategory, jobBody, publishedJob, verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

describe('Ứng tuyển (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let catId: number;
  const http = () => request(app.getHttpServer());

  const newCandidate = async (opts: { verified?: boolean } = {}) => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE, opts);
    const cv = await http()
      .post('/api/v1/cvs')
      .set(bearer(c.accessToken))
      .field('title', 'CV của tôi')
      .attach('file', pdfBuffer(`CV ${c.user.email}`), 'cv.pdf');
    return { ...c, cvId: cv.body.id as number };
  };
  const newJob = (over: Record<string, unknown> = {}) => publishedJob(app, emp, admin, jobBody(catId, over));
  const apply = (c: { accessToken: string; cvId: number }, jobId: number) =>
    http().post('/api/v1/applications').set(bearer(c.accessToken)).send({ jobId, cvId: c.cvId, coverLetter: 'Em rất mong được làm việc' });
  const setStatus = (appId: number, status: string, who = emp) =>
    http().patch(`/api/v1/employer/applications/${appId}/status`).set(bearer(who.accessToken)).send({ status, note: 'ghi chú' });
  const notifCount = async (who: LoggedIn, type?: string) => {
    const rows = await ds.query(`SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 ${type ? 'AND type = $2' : ''}`, type ? [who.user.id, type] : [who.user.id]);
    return rows[0].n as number;
  };

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    admin = await registerAndLogin(app, UserRole.ADMIN);
    ({ emp } = await verifiedEmployer(app, admin));
    catId = (await createCategory(app, admin, 'Công nghệ thông tin')).id;
  });
  afterAll(async () => {
    await app.close();
  });

  it('ứng tuyển thành công → 201 APPLIED, NTD nhận thông báo, có lịch sử', async () => {
    const c = await newCandidate();
    const job = await newJob();
    const before = await notifCount(emp, 'APPLICATION_NEW');
    const res = await apply(c, job.id);
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('APPLIED');
    expect(await notifCount(emp, 'APPLICATION_NEW')).toBe(before + 1);
    const detail = await http().get(`/api/v1/applications/mine/${res.body.id}`).set(bearer(c.accessToken));
    expect(detail.body.history).toHaveLength(1);
    expect(detail.body.history[0]).toMatchObject({ fromStatus: null, toStatus: 'APPLIED' });
    expect(detail.body.job.title).toBe(job.slug ? 'Lập trình viên Backend NodeJS' : '');
  });

  it('ứng tuyển lần 2 → 409', async () => {
    const c = await newCandidate();
    const job = await newJob();
    expect((await apply(c, job.id)).status).toBe(201);
    const res = await apply(c, job.id);
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Bạn đã ứng tuyển tin này');
  });

  it('[Review Focus 1] 2 request cùng lúc → [201, 409] và DB chỉ có 1 dòng', async () => {
    const c = await newCandidate();
    const job = await newJob();
    const [a, b] = await Promise.all([apply(c, job.id), apply(c, job.id)]);
    expect([a.status, b.status].sort((x, y) => x - y)).toEqual([201, 409]);
    const [{ n }] = await ds.query(`SELECT count(*)::int AS n FROM applications WHERE job_id = $1 AND candidate_id = $2`, [job.id, c.user.id]);
    expect(n).toBe(1);
  });

  it('tin DRAFT hoặc CLOSED → 400', async () => {
    const c = await newCandidate();
    const draft = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send(jobBody(catId));
    const r1 = await apply(c, draft.body.id);
    expect(r1.status).toBe(400);
    expect(r1.body.message).toBe('Tin tuyển dụng không còn nhận hồ sơ');
    const job = await newJob();
    await http().post(`/api/v1/employer/jobs/${job.id}/close`).set(bearer(emp.accessToken));
    expect((await apply(c, job.id)).status).toBe(400);
  });

  it('[Review Focus 5] tin hạn hôm nay (giờ VN) → vẫn ứng tuyển được', async () => {
    const c = await newCandidate();
    const job = await newJob();
    await ds.query(`UPDATE jobs SET due_date = $1 WHERE id = $2`, [vnToday(), job.id]);
    expect((await apply(c, job.id)).status).toBe(201);
  });

  it('dùng CV của người khác → 404; chưa xác minh email → 403', async () => {
    const c1 = await newCandidate();
    const c2 = await newCandidate();
    const job = await newJob();
    const res = await http().post('/api/v1/applications').set(bearer(c2.accessToken)).send({ jobId: job.id, cvId: c1.cvId });
    expect(res.status).toBe(404);
    const unv = await newCandidate({ verified: false });
    expect((await apply(unv, job.id)).status).toBe(403);
  });

  it('ứng viên xóa CV sau khi nộp → NTD vẫn tải được bản đã nộp', async () => {
    const c = await newCandidate();
    const job = await newJob();
    const a = await apply(c, job.id);
    await http().delete(`/api/v1/cvs/${c.cvId}`).set(bearer(c.accessToken));
    const file = await http().get(`/api/v1/employer/applications/${a.body.id}/cv`).set(bearer(emp.accessToken)).buffer(true);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toContain('application/pdf');
    expect(file.body.toString()).toContain(`CV ${c.user.email}`);
  });

  it('NTD mở hồ sơ → tự chuyển VIEWED, lịch sử 2 dòng, ứng viên được báo', async () => {
    const c = await newCandidate();
    const job = await newJob();
    const a = await apply(c, job.id);
    const res = await http().get(`/api/v1/employer/applications/${a.body.id}`).set(bearer(emp.accessToken));
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('VIEWED');
    expect(res.body.history.map((h: { toStatus: string }) => h.toStatus)).toEqual(['APPLIED', 'VIEWED']);
    expect(res.body.candidate.fullName).toBeTruthy();
    expect(await notifCount(c, 'APPLICATION_STATUS')).toBe(1);
    // mở lại lần nữa không tạo thêm lịch sử
    const again = await http().get(`/api/v1/employer/applications/${a.body.id}`).set(bearer(emp.accessToken));
    expect(again.body.history).toHaveLength(2);
  });

  it('nhảy cóc VIEWED → HIRED → 409', async () => {
    const c = await newCandidate();
    const job = await newJob();
    const a = await apply(c, job.id);
    await http().get(`/api/v1/employer/applications/${a.body.id}`).set(bearer(emp.accessToken));
    const res = await setStatus(a.body.id, 'HIRED');
    expect(res.status).toBe(409);
  });

  it('luồng đầy đủ SHORTLISTED → INTERVIEW → OFFERED → HIRED: mỗi bước 1 thông báo', async () => {
    const c = await newCandidate();
    const job = await newJob();
    const a = await apply(c, job.id);
    await http().get(`/api/v1/employer/applications/${a.body.id}`).set(bearer(emp.accessToken)); // VIEWED (1 thông báo)
    for (const s of ['SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED']) {
      const r = await setStatus(a.body.id, s);
      expect(r.status).toBe(200);
      expect(r.body.status).toBe(s);
    }
    expect(await notifCount(c, 'APPLICATION_STATUS')).toBe(5);
    const mine = await http().get(`/api/v1/applications/mine/${a.body.id}`).set(bearer(c.accessToken));
    expect(mine.body.history.map((h: { toStatus: string }) => h.toStatus)).toEqual([
      'APPLIED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED',
    ]);
  });

  it('NTD công ty khác xem hồ sơ → 403; xem danh sách hồ sơ của tin không phải của mình → 404', async () => {
    const c = await newCandidate();
    const job = await newJob();
    const a = await apply(c, job.id);
    const { emp: other } = await verifiedEmployer(app, admin, 'Công ty Lạ');
    expect((await http().get(`/api/v1/employer/applications/${a.body.id}`).set(bearer(other.accessToken))).status).toBe(403);
    expect((await setStatus(a.body.id, 'REJECTED', other)).status).toBe(403);
    expect((await http().get(`/api/v1/employer/jobs/${job.id}/applications`).set(bearer(other.accessToken))).status).toBe(404);
  });

  it('rút hồ sơ: khi OFFERED → 409, khi SHORTLISTED → 200; rút rồi ứng tuyển lại → 409', async () => {
    const c = await newCandidate();
    const job1 = await newJob();
    const a1 = await apply(c, job1.id);
    await http().get(`/api/v1/employer/applications/${a1.body.id}`).set(bearer(emp.accessToken));
    for (const s of ['SHORTLISTED', 'INTERVIEW', 'OFFERED']) await setStatus(a1.body.id, s);
    expect((await http().post(`/api/v1/applications/mine/${a1.body.id}/withdraw`).set(bearer(c.accessToken))).status).toBe(409);

    const job2 = await newJob();
    const a2 = await apply(c, job2.id);
    await http().get(`/api/v1/employer/applications/${a2.body.id}`).set(bearer(emp.accessToken));
    await setStatus(a2.body.id, 'SHORTLISTED');
    const w = await http().post(`/api/v1/applications/mine/${a2.body.id}/withdraw`).set(bearer(c.accessToken));
    expect(w.status).toBe(200);
    expect(w.body.status).toBe('WITHDRAWN');
    expect((await apply(c, job2.id)).status).toBe(409);
  });

  it('danh sách hồ sơ theo tin: lọc trạng thái + đếm theo trạng thái', async () => {
    const job = await newJob();
    const c1 = await newCandidate();
    const c2 = await newCandidate();
    const a1 = await apply(c1, job.id);
    await apply(c2, job.id);
    await http().get(`/api/v1/employer/applications/${a1.body.id}`).set(bearer(emp.accessToken));
    await setStatus(a1.body.id, 'REJECTED');
    const all = await http().get(`/api/v1/employer/jobs/${job.id}/applications`).set(bearer(emp.accessToken));
    expect(all.body.meta.total).toBe(2);
    expect(all.body.meta.statusCounts).toMatchObject({ APPLIED: 1, REJECTED: 1 });
    const rej = await http().get(`/api/v1/employer/jobs/${job.id}/applications?status=REJECTED`).set(bearer(emp.accessToken));
    expect(rej.body.items.map((i: { id: number }) => i.id)).toEqual([a1.body.id]);
    const jobList = await http().get('/api/v1/employer/jobs').set(bearer(emp.accessToken));
    expect(jobList.body.items.find((j: { id: number }) => j.id === job.id).applicationCount).toBe(2);
  });

  it('ghi chú của NTD', async () => {
    const c = await newCandidate();
    const job = await newJob();
    const a = await apply(c, job.id);
    const res = await http().patch(`/api/v1/employer/applications/${a.body.id}/note`).set(bearer(emp.accessToken)).send({ note: 'Ứng viên tiềm năng' });
    expect(res.status).toBe(200);
    expect(res.body.employerNote).toBe('Ứng viên tiềm năng');
    const mine = await http().get(`/api/v1/applications/mine/${a.body.id}`).set(bearer(c.accessToken));
    expect(mine.body.employerNote).toBeUndefined(); // ứng viên không thấy ghi chú nội bộ
  });

  it('danh sách hồ sơ của ứng viên, lọc trạng thái; người khác xem chi tiết → 404', async () => {
    const c = await newCandidate();
    const job = await newJob();
    const a = await apply(c, job.id);
    const list = await http().get('/api/v1/applications/mine').set(bearer(c.accessToken));
    expect(list.body.items.map((i: { id: number }) => i.id)).toEqual([a.body.id]);
    expect(list.body.items[0].company.name).toBeTruthy();
    const f = await http().get('/api/v1/applications/mine?status=HIRED').set(bearer(c.accessToken));
    expect(f.body.items).toHaveLength(0);
    const other = await newCandidate();
    expect((await http().get(`/api/v1/applications/mine/${a.body.id}`).set(bearer(other.accessToken))).status).toBe(404);
  });

  it('transaction: tạo thông báo lỗi → trạng thái và lịch sử KHÔNG đổi', async () => {
    const c = await newCandidate();
    const job = await newJob();
    const a = await apply(c, job.id);
    await http().get(`/api/v1/employer/applications/${a.body.id}`).set(bearer(emp.accessToken)); // VIEWED
    const spy = vi.spyOn(app.get(NotificationsService), 'create').mockRejectedValueOnce(new Error('giả lập lỗi'));
    const res = await setStatus(a.body.id, 'SHORTLISTED');
    spy.mockRestore();
    expect(res.status).toBe(500);
    const [row] = await ds.query(`SELECT status FROM applications WHERE id = $1`, [a.body.id]);
    expect(row.status).toBe('VIEWED');
    const [{ n }] = await ds.query(`SELECT count(*)::int AS n FROM application_status_history WHERE application_id = $1`, [a.body.id]);
    expect(n).toBe(2);
  });
  it('GET /applications/mine/job-ids → id các tin đã nộp, kể cả hồ sơ đã rút', async () => {
    const c = await newCandidate();
    const jobA = await newJob();
    const jobB = await newJob();
    await newJob(); // tin không nộp
    await apply(c, jobA.id);
    const b = await apply(c, jobB.id);
    await http().post(`/api/v1/applications/mine/${b.body.id}/withdraw`).set(bearer(c.accessToken));
    const res = await http().get('/api/v1/applications/mine/job-ids').set(bearer(c.accessToken));
    expect(res.status).toBe(200);
    expect([...res.body].sort((x: number, y: number) => x - y)).toEqual([jobA.id, jobB.id].sort((x, y) => x - y));
  });

  it('GET /applications/mine/job-ids: NTD → 403, khách → 401', async () => {
    expect((await http().get('/api/v1/applications/mine/job-ids').set(bearer(emp.accessToken))).status).toBe(403);
    expect((await http().get('/api/v1/applications/mine/job-ids')).status).toBe(401);
  });
});
