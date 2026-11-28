import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { addDays, vnToday } from '../src/common/utils/vn-date.js';
import { JobsCron } from '../src/modules/jobs/jobs.cron.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { createCategory, jobBody, publishedJob, verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

describe('Tin tuyển dụng — vòng đời (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let catId: number;
  const http = () => request(app.getHttpServer());
  const publicIds = async () =>
    (await http().get('/api/v1/jobs?limit=50')).body.items.map((j: { id: number }) => j.id);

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

  it('tạo tin → DRAFT, mô tả đã lọc script, slug kèm id', async () => {
    const res = await http()
      .post('/api/v1/employer/jobs')
      .set(bearer(emp.accessToken))
      .send(jobBody(catId, { description: '<script>alert(1)</script><p>OK</p>' }));
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('DRAFT');
    expect(res.body.description).toBe('<p>OK</p>');
    expect(res.body.slug).toBe(`lap-trinh-vien-backend-nodejs-${res.body.id}`);
    expect(res.body.locations[0].provinceName).toBe('Thành phố Hà Nội');
  });

  it('lương tối thiểu > tối đa → 400', async () => {
    const res = await http()
      .post('/api/v1/employer/jobs')
      .set(bearer(emp.accessToken))
      .send(jobBody(catId, { salaryMin: 30000000, salaryMax: 10000000 }));
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Lương tối thiểu phải nhỏ hơn hoặc bằng lương tối đa');
  });

  it('không thỏa thuận mà thiếu lương → 400', async () => {
    const res = await http()
      .post('/api/v1/employer/jobs')
      .set(bearer(emp.accessToken))
      .send(jobBody(catId, { salaryMin: undefined, salaryMax: undefined }));
    expect(res.status).toBe(400);
  });

  it('hạn nộp hôm nay → 400; quá 90 ngày → 400', async () => {
    const today = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send(jobBody(catId, { dueDate: vnToday() }));
    expect(today.status).toBe(400);
    expect(today.body.message).toBe('Hạn nộp phải từ ngày mai');
    const far = await http()
      .post('/api/v1/employer/jobs')
      .set(bearer(emp.accessToken))
      .send(jobBody(catId, { dueDate: addDays(vnToday(), 91) }));
    expect(far.status).toBe(400);
    expect(far.body.message).toBe('Hạn nộp tối đa 90 ngày kể từ hôm nay');
  });

  it('công ty chưa xác minh gửi duyệt → 409', async () => {
    const e2 = await registerAndLogin(app, UserRole.EMPLOYER);
    await http()
      .post('/api/v1/companies')
      .set(bearer(e2.accessToken))
      .send({ taxCode: '0300000001', name: 'Chưa duyệt', addresses: [{ provinceId: 1, addressDetail: 'Hà Nội' }] });
    const job = await http().post('/api/v1/employer/jobs').set(bearer(e2.accessToken)).send(jobBody(catId));
    expect(job.status).toBe(201);
    const res = await http().post(`/api/v1/employer/jobs/${job.body.id}/submit`).set(bearer(e2.accessToken));
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Công ty chưa được xác minh');
  });

  it('NTD công ty khác xem/sửa → 404', async () => {
    const job = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send(jobBody(catId));
    const { emp: other } = await verifiedEmployer(app, admin, 'Công ty Khác');
    expect((await http().get(`/api/v1/employer/jobs/${job.body.id}`).set(bearer(other.accessToken))).status).toBe(404);
    expect(
      (await http().patch(`/api/v1/employer/jobs/${job.body.id}`).set(bearer(other.accessToken)).send({ quantity: 3 })).status,
    ).toBe(404);
  });

  it('gửi duyệt → PENDING; sửa khi PENDING → 409; admin duyệt → xuất hiện công khai', async () => {
    const job = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send(jobBody(catId));
    const sub = await http().post(`/api/v1/employer/jobs/${job.body.id}/submit`).set(bearer(emp.accessToken));
    expect(sub.body.status).toBe('PENDING');
    const edit = await http().patch(`/api/v1/employer/jobs/${job.body.id}`).set(bearer(emp.accessToken)).send({ quantity: 5 });
    expect(edit.status).toBe(409);
    expect(await publicIds()).not.toContain(job.body.id);
    const pending = await http().get('/api/v1/admin/jobs?status=PENDING').set(bearer(admin.accessToken));
    expect(pending.body.items.map((j: { id: number }) => j.id)).toContain(job.body.id);
    const ok = await http().post(`/api/v1/admin/jobs/${job.body.id}/approve`).set(bearer(admin.accessToken));
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('PUBLISHED');
    expect(ok.body.publishedAt).toBeTruthy();
    expect(await publicIds()).toContain(job.body.id);
  });

  it('admin từ chối cần lý do; bị từ chối → sửa & gửi lại', async () => {
    const job = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send(jobBody(catId));
    await http().post(`/api/v1/employer/jobs/${job.body.id}/submit`).set(bearer(emp.accessToken));
    const bad = await http().post(`/api/v1/admin/jobs/${job.body.id}/reject`).set(bearer(admin.accessToken)).send({ reason: 'x' });
    expect(bad.status).toBe(400);
    const rej = await http()
      .post(`/api/v1/admin/jobs/${job.body.id}/reject`)
      .set(bearer(admin.accessToken))
      .send({ reason: 'Mô tả công việc chưa rõ ràng' });
    expect(rej.body).toMatchObject({ status: 'REJECTED', rejectReason: 'Mô tả công việc chưa rõ ràng' });
    const edit = await http().patch(`/api/v1/employer/jobs/${job.body.id}`).set(bearer(emp.accessToken)).send({ quantity: 4 });
    expect(edit.status).toBe(200);
    const sub = await http().post(`/api/v1/employer/jobs/${job.body.id}/submit`).set(bearer(emp.accessToken));
    expect(sub.body).toMatchObject({ status: 'PENDING', rejectReason: null });
  });

  it('sửa tiêu đề tin đang đăng → về PENDING và biến khỏi danh sách công khai', async () => {
    const job = await publishedJob(app, emp, admin, jobBody(catId));
    const minor = await http().patch(`/api/v1/employer/jobs/${job.id}`).set(bearer(emp.accessToken)).send({ quantity: 9 });
    expect(minor.body.status).toBe('PUBLISHED'); // sửa trường không quan trọng vẫn giữ PUBLISHED
    const res = await http()
      .patch(`/api/v1/employer/jobs/${job.id}`)
      .set(bearer(emp.accessToken))
      .send({ title: 'Senior Backend NodeJS' });
    expect(res.body.status).toBe('PENDING');
    expect(await publicIds()).not.toContain(job.id);
  });

  it('đóng tin → biến khỏi công khai; xóa tin không phải DRAFT → 409', async () => {
    const job = await publishedJob(app, emp, admin, jobBody(catId));
    const close = await http().post(`/api/v1/employer/jobs/${job.id}/close`).set(bearer(emp.accessToken));
    expect(close.body.status).toBe('CLOSED');
    expect(await publicIds()).not.toContain(job.id);
    const del = await http().delete(`/api/v1/employer/jobs/${job.id}`).set(bearer(emp.accessToken));
    expect(del.status).toBe(409);
  });

  it('xóa tin DRAFT → 204', async () => {
    const job = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send(jobBody(catId));
    expect((await http().delete(`/api/v1/employer/jobs/${job.body.id}`).set(bearer(emp.accessToken))).status).toBe(204);
    expect((await http().get(`/api/v1/employer/jobs/${job.body.id}`).set(bearer(emp.accessToken))).status).toBe(404);
  });

  it('nhân bản → DRAFT mới, tiêu đề thêm (bản sao), hạn nộp để trống; gửi duyệt khi thiếu hạn → 400', async () => {
    const job = await publishedJob(app, emp, admin, jobBody(catId));
    const dup = await http().post(`/api/v1/employer/jobs/${job.id}/duplicate`).set(bearer(emp.accessToken));
    expect(dup.status).toBe(201);
    expect(dup.body).toMatchObject({ status: 'DRAFT', dueDate: null, title: 'Lập trình viên Backend NodeJS (bản sao)' });
    expect(dup.body.locations).toHaveLength(1);
    const sub = await http().post(`/api/v1/employer/jobs/${dup.body.id}/submit`).set(bearer(emp.accessToken));
    expect(sub.status).toBe(400);
    expect(sub.body.message).toBe('Vui lòng chọn hạn nộp hồ sơ');
  });

  it('xem chi tiết 2 lần liên tiếp → lượt xem chỉ +1', async () => {
    const job = await publishedJob(app, emp, admin, jobBody(catId));
    const r1 = await http().get(`/api/v1/jobs/${job.slug}`);
    expect(r1.status).toBe(200);
    expect(r1.body.company.name).toBeTruthy();
    await http().get(`/api/v1/jobs/${job.slug}`);
    const [{ view_count }] = await ds.query(`SELECT view_count FROM jobs WHERE id = $1`, [job.id]);
    expect(view_count).toBe(1);
  });

  it('chi tiết tin DRAFT qua đường công khai → 404', async () => {
    const job = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send(jobBody(catId));
    expect((await http().get(`/api/v1/jobs/${job.body.slug}`)).status).toBe(404);
  });

  it('tin liên quan cùng ngành, không gồm chính nó', async () => {
    const a = await publishedJob(app, emp, admin, jobBody(catId));
    const res = await http().get(`/api/v1/jobs/${a.slug}/related`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.map((j: { id: number }) => j.id)).not.toContain(a.id);
  });

  it('xóa ngành đang có tin → 409', async () => {
    const res = await http().delete(`/api/v1/admin/categories/${catId}`).set(bearer(admin.accessToken));
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Ngành nghề đang được sử dụng');
  });

  it('[Review Focus 5] hạn nộp hôm nay (giờ VN) vẫn hiện công khai; cron chỉ hết hạn tin của hôm qua', async () => {
    const todayJob = await publishedJob(app, emp, admin, jobBody(catId, { title: 'Tin hạn hôm nay' }));
    const oldJob = await publishedJob(app, emp, admin, jobBody(catId, { title: 'Tin hạn hôm qua' }));
    await ds.query(`UPDATE jobs SET due_date = $1 WHERE id = $2`, [vnToday(), todayJob.id]);
    await ds.query(`UPDATE jobs SET due_date = $1 WHERE id = $2`, [addDays(vnToday(), -1), oldJob.id]);
    expect(await publicIds()).toContain(todayJob.id);
    expect(await publicIds()).not.toContain(oldJob.id);
    const n = await app.get(JobsCron).expireJobs();
    expect(n).toBeGreaterThanOrEqual(1);
    const rows = await ds.query(`SELECT id, status FROM jobs WHERE id = ANY($1)`, [[todayJob.id, oldJob.id]]);
    const st = Object.fromEntries(rows.map((r: { id: number; status: string }) => [r.id, r.status]));
    expect(st[todayJob.id]).toBe('PUBLISHED');
    expect(st[oldJob.id]).toBe('EXPIRED');
  });

  it('danh sách tin của NTD lọc theo trạng thái', async () => {
    const res = await http().get('/api/v1/employer/jobs?status=CLOSED').set(bearer(emp.accessToken));
    expect(res.status).toBe(200);
    expect(res.body.items.every((j: { status: string }) => j.status === 'CLOSED')).toBe(true);
    expect(res.body.meta.total).toBeGreaterThan(0);
  });

  it('ứng viên gọi API NTD → 403', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    expect((await http().get('/api/v1/employer/jobs').set(bearer(c.accessToken))).status).toBe(403);
  });
});
