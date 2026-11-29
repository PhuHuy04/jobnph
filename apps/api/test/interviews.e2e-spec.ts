import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { pdfBuffer } from './utils/fixtures.js';
import { createCategory, jobBody, publishedJob, verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

const inMinutes = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
const inDays = (d: number) => inMinutes(d * 24 * 60);

describe('Hẹn phỏng vấn (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let emp2: LoggedIn;
  let catId: number;
  const http = () => request(app.getHttpServer());

  /** Ứng viên nộp hồ sơ, NTD đưa tới trạng thái mong muốn. */
  const applicationAt = async (status: 'VIEWED' | 'SHORTLISTED' | 'INTERVIEW' = 'SHORTLISTED') => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    const cv = await http().post('/api/v1/cvs').set(bearer(c.accessToken)).field('title', 'CV').attach('file', pdfBuffer(), 'cv.pdf');
    const job = await publishedJob(app, emp, admin, jobBody(catId));
    const a = await http().post('/api/v1/applications').set(bearer(c.accessToken)).send({ jobId: job.id, cvId: cv.body.id });
    const id = a.body.id as number;
    await http().get(`/api/v1/employer/applications/${id}`).set(bearer(emp.accessToken)); // → VIEWED
    const path: string[] = { VIEWED: [], SHORTLISTED: ['SHORTLISTED'], INTERVIEW: ['SHORTLISTED', 'INTERVIEW'] }[status];
    for (const s of path) {
      await http().patch(`/api/v1/employer/applications/${id}/status`).set(bearer(emp.accessToken)).send({ status: s });
    }
    return { c, id };
  };
  const body = (over: Record<string, unknown> = {}) => ({
    scheduledAt: inDays(3),
    durationMinutes: 45,
    mode: 'ONLINE',
    locationOrLink: 'https://meet.google.com/abc-defg-hij',
    note: 'Mang theo laptop',
    ...over,
  });
  const schedule = (appId: number, over: Record<string, unknown> = {}, who = emp) =>
    http().post(`/api/v1/employer/applications/${appId}/interviews`).set(bearer(who.accessToken)).send(body(over));
  const notifs = async (u: LoggedIn, type: string) =>
    (await ds.query(`SELECT count(*)::int n FROM notifications WHERE user_id=$1 AND type=$2`, [u.user.id, type]))[0].n as number;

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    admin = await registerAndLogin(app, UserRole.ADMIN);
    ({ emp } = await verifiedEmployer(app, admin));
    ({ emp: emp2 } = await verifiedEmployer(app, admin));
    catId = (await createCategory(app, admin, 'Nhân sự')).id;
  });
  afterAll(async () => {
    await app.close();
  });

  it('hẹn hồ sơ SHORTLISTED → 201, hồ sơ thành INTERVIEW, lịch sử "Hẹn phỏng vấn", đúng 1 thông báo INTERVIEW_SCHEDULED', async () => {
    const { c, id } = await applicationAt('SHORTLISTED');
    const statusBefore = await notifs(c, 'APPLICATION_STATUS');
    const res = await schedule(id);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ applicationId: id, mode: 'ONLINE', durationMinutes: 45, status: 'SCHEDULED', note: 'Mang theo laptop' });
    const detail = await http().get(`/api/v1/applications/mine/${id}`).set(bearer(c.accessToken));
    expect(detail.body.status).toBe('INTERVIEW');
    expect(detail.body.history.at(-1)).toMatchObject({ fromStatus: 'SHORTLISTED', toStatus: 'INTERVIEW', note: 'Hẹn phỏng vấn' });
    expect(await notifs(c, 'INTERVIEW_SCHEDULED')).toBe(1);
    expect(await notifs(c, 'APPLICATION_STATUS')).toBe(statusBefore); // không báo trùng
    const [n] = await ds.query(`SELECT link FROM notifications WHERE user_id=$1 AND type='INTERVIEW_SCHEDULED'`, [c.user.id]);
    expect(n.link).toBe(`/ung-vien/viec-da-ung-tuyen/${id}`);
  });

  it('hồ sơ đã ở INTERVIEW → hẹn thêm vòng 2 được, trạng thái giữ nguyên', async () => {
    const { id } = await applicationAt('INTERVIEW');
    expect((await schedule(id)).status).toBe(201);
    expect((await schedule(id, { scheduledAt: inDays(7) })).status).toBe(201);
    expect((await ds.query(`SELECT count(*)::int n FROM interviews WHERE application_id=$1`, [id]))[0].n).toBe(2);
  });

  it('hồ sơ VIEWED → 409', async () => {
    const { id } = await applicationAt('VIEWED');
    const res = await schedule(id);
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Chỉ hẹn phỏng vấn hồ sơ ở trạng thái Phù hợp hoặc Phỏng vấn');
  });

  it('dữ liệu sai → 400 (link "abc", giờ quá khứ, 61 ngày nữa, thời lượng 10 phút)', async () => {
    const { id } = await applicationAt('SHORTLISTED');
    expect((await schedule(id, { locationOrLink: 'abc' })).body.message).toBe('Link phỏng vấn phải bắt đầu bằng http:// hoặc https://');
    expect((await schedule(id, { scheduledAt: inMinutes(-60) })).status).toBe(400);
    expect((await schedule(id, { scheduledAt: inDays(61) })).status).toBe(400);
    expect((await schedule(id, { durationMinutes: 10 })).status).toBe(400);
    expect((await schedule(id, { mode: 'PHONE' })).status).toBe(400);
  });

  it('NTD công ty khác → 403 (giống quyền xem hồ sơ); ứng viên gọi → 403', async () => {
    const { c, id } = await applicationAt('SHORTLISTED');
    expect((await schedule(id, {}, emp2)).status).toBe(403);
    expect((await schedule(id, {}, c)).status).toBe(403);
  });

  it('dời lịch → INTERVIEW_UPDATED; hủy → CANCELLED + INTERVIEW_CANCELLED; hủy lần 2 / sửa lịch đã hủy → 409', async () => {
    const { c, id } = await applicationAt('SHORTLISTED');
    const iv = (await schedule(id)).body;
    const moved = await http().patch(`/api/v1/employer/interviews/${iv.id}`).set(bearer(emp.accessToken))
      .send({ scheduledAt: inDays(5), mode: 'ONSITE', locationOrLink: 'Tầng 5, 12 Duy Tân, Cầu Giấy' });
    expect(moved.status).toBe(200);
    expect(moved.body).toMatchObject({ mode: 'ONSITE', locationOrLink: 'Tầng 5, 12 Duy Tân, Cầu Giấy' });
    expect(await notifs(c, 'INTERVIEW_UPDATED')).toBe(1);
    // đổi sang ONSITE mà vẫn giữ link cũ → 400
    expect((await http().patch(`/api/v1/employer/interviews/${iv.id}`).set(bearer(emp.accessToken)).send({ mode: 'ONLINE' })).status).toBe(400);
    expect((await http().patch(`/api/v1/employer/interviews/${iv.id}`).set(bearer(emp2.accessToken)).send({ note: 'x' })).status).toBe(403);

    const cancel = () => http().post(`/api/v1/employer/interviews/${iv.id}/cancel`).set(bearer(emp.accessToken)).send({ reason: 'Người phỏng vấn bận đột xuất' });
    const r1 = await cancel();
    expect(r1.status).toBe(200);
    expect(r1.body).toMatchObject({ status: 'CANCELLED', cancelReason: 'Người phỏng vấn bận đột xuất' });
    expect(await notifs(c, 'INTERVIEW_CANCELLED')).toBe(1);
    expect((await cancel()).status).toBe(409);
    expect((await http().patch(`/api/v1/employer/interviews/${iv.id}`).set(bearer(emp.accessToken)).send({ note: 'x' })).status).toBe(409);
    expect((await http().post(`/api/v1/employer/interviews/${iv.id}/cancel`).set(bearer(emp.accessToken)).send({ reason: 'x' })).status).toBe(400);
  });

  it('ứng viên rút hồ sơ → lịch tương lai tự CANCELLED "Ứng viên đã rút hồ sơ"; từ chối → "Hồ sơ đã bị từ chối"', async () => {
    const a1 = await applicationAt('SHORTLISTED');
    await schedule(a1.id);
    expect((await http().post(`/api/v1/applications/mine/${a1.id}/withdraw`).set(bearer(a1.c.accessToken))).status).toBe(200);
    const [r1] = await ds.query(`SELECT status, cancel_reason FROM interviews WHERE application_id=$1`, [a1.id]);
    expect(r1).toEqual({ status: 'CANCELLED', cancel_reason: 'Ứng viên đã rút hồ sơ' });

    const a2 = await applicationAt('SHORTLISTED');
    await schedule(a2.id);
    await http().patch(`/api/v1/employer/applications/${a2.id}/status`).set(bearer(emp.accessToken)).send({ status: 'REJECTED' });
    const [r2] = await ds.query(`SELECT status, cancel_reason FROM interviews WHERE application_id=$1`, [a2.id]);
    expect(r2).toEqual({ status: 'CANCELLED', cancel_reason: 'Hồ sơ đã bị từ chối' });
  });

  it('chi tiết hồ sơ (ứng viên + NTD) có mảng interviews, sắp theo giờ hẹn (sớm trước)', async () => {
    const { c, id } = await applicationAt('SHORTLISTED');
    await schedule(id, { scheduledAt: inDays(4) });
    await schedule(id, { scheduledAt: inDays(2) });
    const mine = await http().get(`/api/v1/applications/mine/${id}`).set(bearer(c.accessToken));
    const empView = await http().get(`/api/v1/employer/applications/${id}`).set(bearer(emp.accessToken));
    for (const r of [mine, empView]) {
      expect(r.body.interviews).toHaveLength(2);
      expect(new Date(r.body.interviews[0].scheduledAt) < new Date(r.body.interviews[1].scheduledAt)).toBe(true);
      expect(r.body.interviews[0]).toHaveProperty('locationOrLink');
    }
  });

  it('GET /employer/interviews chỉ lịch công ty mình, sắp theo giờ; GET /interviews/mine chỉ lịch của ứng viên', async () => {
    const { c, id } = await applicationAt('SHORTLISTED');
    await schedule(id, { scheduledAt: inDays(6) });
    const other = await applicationAt('SHORTLISTED');
    await schedule(other.id, { scheduledAt: inDays(1) });

    const list = await http().get('/api/v1/employer/interviews').set(bearer(emp.accessToken));
    expect(list.status).toBe(200);
    const times = list.body.items.map((x: { scheduledAt: string }) => x.scheduledAt);
    expect([...times].sort((a: string, b: string) => a.localeCompare(b))).toEqual(times);
    expect(list.body.items[0]).toHaveProperty('candidate.fullName');
    expect(list.body.items[0]).toHaveProperty('job.title');
    expect(list.body.items[0]).toHaveProperty('application.id');
    expect((await http().get('/api/v1/employer/interviews').set(bearer(emp2.accessToken))).body.items).toHaveLength(0);
    expect((await http().get('/api/v1/employer/interviews?from=2026-13-01').set(bearer(emp.accessToken))).status).toBe(400);

    const mine = await http().get('/api/v1/interviews/mine').set(bearer(c.accessToken));
    expect(mine.status).toBe(200);
    expect(mine.body.items).toHaveLength(1);
    expect(mine.body.items[0]).toMatchObject({ applicationId: id, job: { title: expect.any(String) }, company: { name: expect.any(String) } });
  });

  it('[review #4] 10 phút trước giờ hẹn vẫn sửa được link (giờ giữ nguyên, kể cả gửi lại đúng giờ cũ); đổi sang giờ quá gần → 400', async () => {
    const { c, id } = await applicationAt('SHORTLISTED');
    const iv = (await schedule(id)).body;
    const soon = new Date(Date.now() + 10 * 60_000);
    await ds.query(`UPDATE interviews SET scheduled_at = $2 WHERE id = $1`, [iv.id, soon]);
    const patch = (body: object) => http().patch(`/api/v1/employer/interviews/${iv.id}`).set(bearer(emp.accessToken)).send(body);
    const r1 = await patch({ locationOrLink: 'https://meet.google.com/link-moi' });
    expect(r1.status).toBe(200);
    expect(r1.body.locationOrLink).toBe('https://meet.google.com/link-moi');
    expect((await patch({ scheduledAt: soon.toISOString(), note: 'Link mới ở trên' })).status).toBe(200);
    expect((await patch({ scheduledAt: new Date(Date.now() + 5 * 60_000).toISOString() })).status).toBe(400);
    expect(await notifs(c, 'INTERVIEW_UPDATED')).toBe(2);
  });
});
