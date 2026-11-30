import type { INestApplication } from '@nestjs/common';
import { existsSync } from 'node:fs';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { StorageService } from '../src/modules/storage/storage.service.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { DEFAULT_PASSWORD } from './utils/factories.js';
import { pdfBuffer, pngBuffer } from './utils/fixtures.js';
import { createCategory, jobBody, publishedJob, verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

describe('Tài khoản: tải dữ liệu + tự xóa (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let storage: StorageService;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let companyId: number;
  let catId: number;
  const http = () => request(app.getHttpServer());

  /** Ứng viên có đủ dữ liệu: ảnh, CV, hồ sơ ứng tuyển, việc đã lưu, công ty theo dõi, đánh giá. */
  async function fullCandidate() {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    await http().patch('/api/v1/candidates/me').set(bearer(c.accessToken)).send({ phone: '0912345678', headline: 'Kế toán' });
    await http().post('/api/v1/candidates/me/avatar').set(bearer(c.accessToken)).attach('file', pngBuffer(), 'a.png');
    const cv = await http()
      .post('/api/v1/cvs')
      .set(bearer(c.accessToken))
      .field('title', 'CV kế toán')
      .attach('file', pdfBuffer('CV cá nhân'), 'cv.pdf');
    const job = await publishedJob(app, emp, admin, jobBody(catId));
    const application = await http()
      .post('/api/v1/applications')
      .set(bearer(c.accessToken))
      .send({ jobId: job.id, cvId: cv.body.id, coverLetter: 'Thư giới thiệu riêng tư' });
    await http().put(`/api/v1/saved-jobs/${job.id}`).set(bearer(c.accessToken));
    await http().put(`/api/v1/companies/${companyId}/follow`).set(bearer(c.accessToken));
    await http()
      .post(`/api/v1/companies/${companyId}/reviews`)
      .set(bearer(c.accessToken))
      .send({ rating: 1, title: 'Không như mong đợi', pros: 'Văn phòng gần nhà', cons: 'Quy trình rườm rà', isAnonymous: true });
    return { ...c, jobId: job.id, applicationId: application.body.id as number };
  }

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    storage = app.get(StorageService);
    await resetDb(ds);
    admin = await registerAndLogin(app, UserRole.ADMIN);
    ({ emp, companyId } = await verifiedEmployer(app, admin));
    catId = (await createCategory(app, admin, 'Kế toán')).id;
  });
  afterAll(async () => {
    await app.close();
  });

  it('tải dữ liệu của tôi → JSON đủ mục, không có mật khẩu/token', async () => {
    const c = await fullCandidate();
    const res = await http().get('/api/v1/account/export').set(bearer(c.accessToken));
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(res.body.account.email).toBe(c.user.email);
    expect(res.body.profile).toMatchObject({ phone: '0912345678', headline: 'Kế toán', hasAvatar: true });
    expect(res.body.cvs).toHaveLength(1);
    expect(res.body.applications[0]).toMatchObject({ status: 'APPLIED', coverLetter: 'Thư giới thiệu riêng tư' });
    expect(res.body.applications[0].history).toHaveLength(1);
    expect(res.body.savedJobs).toHaveLength(1);
    expect(res.body.followedCompanies).toHaveLength(1);
    expect(res.body.reviews).toHaveLength(1);
    expect(JSON.stringify(res.body)).not.toMatch(/password|token_hash/i);
  });

  it('chưa đăng nhập → 401', async () => {
    expect((await http().get('/api/v1/account/export')).status).toBe(401);
    expect((await http().delete('/api/v1/account').send({ password: 'x' })).status).toBe(401);
  });

  it('sai mật khẩu → 401, không xóa gì', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    const res = await http().delete('/api/v1/account').set(bearer(c.accessToken)).send({ password: 'SaiMatKhau1' });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Mật khẩu không đúng');
    expect((await http().get('/api/v1/candidates/me').set(bearer(c.accessToken))).status).toBe(200);
  });

  it('ứng viên xóa tài khoản → dữ liệu cá nhân bị gỡ, phiên bị thu hồi, email đăng ký lại được', async () => {
    const c = await fullCandidate();
    const [{ avatar_key: avatarKey }] = await ds.query(`SELECT avatar_key FROM candidate_profiles WHERE user_id=$1`, [c.user.id]);
    const [{ file_key: cvKey }] = await ds.query(`SELECT file_key FROM cvs WHERE candidate_id=$1`, [c.user.id]);
    const [{ cv_file_key_snapshot: snapKey }] = await ds.query(`SELECT cv_file_key_snapshot FROM applications WHERE id=$1`, [c.applicationId]);
    for (const k of [avatarKey, cvKey, snapKey]) expect(existsSync(storage.resolve(k))).toBe(true);
    const [before] = await ds.query(`SELECT rating_count FROM companies WHERE id=$1`, [companyId]);

    const res = await http().delete('/api/v1/account').set(bearer(c.accessToken)).set('Cookie', c.refreshCookie).send({ password: DEFAULT_PASSWORD });
    expect(res.status).toBe(204);
    expect(String(res.headers['set-cookie'])).toMatch(/refresh_token=;/);

    // Phiên: access token bị chặn ngay, refresh token bị thu hồi, không đăng nhập lại được
    expect((await http().get('/api/v1/candidates/me').set(bearer(c.accessToken))).status).toBe(401);
    expect((await http().post('/api/v1/auth/refresh').set('Cookie', c.refreshCookie)).status).toBe(401);
    expect((await http().post('/api/v1/auth/login').send({ email: c.user.email, password: DEFAULT_PASSWORD })).status).toBe(401);

    // Dữ liệu cá nhân
    const [u] = await ds.query(`SELECT email, full_name, deleted_at FROM users WHERE id=$1`, [c.user.id]);
    expect(u).toMatchObject({ email: `deleted-${c.user.id}@deleted.invalid`, full_name: 'Người dùng đã xóa' });
    expect(u.deleted_at).not.toBeNull();
    const [p] = await ds.query(`SELECT full_name, phone, headline, avatar_key FROM candidate_profiles WHERE user_id=$1`, [c.user.id]);
    expect(p).toEqual({ full_name: 'Người dùng đã xóa', phone: null, headline: null, avatar_key: null });
    const [cv] = await ds.query(`SELECT file_key, builder_data, deleted_at FROM cvs WHERE candidate_id=$1`, [c.user.id]);
    expect(cv.file_key).toBeNull();
    expect(cv.deleted_at).not.toBeNull();
    for (const k of [avatarKey, cvKey, snapKey]) expect(existsSync(storage.resolve(k))).toBe(false);
    for (const t of ['saved_jobs', 'company_follows']) {
      expect((await ds.query(`SELECT count(*)::int AS n FROM ${t} WHERE candidate_id=$1`, [c.user.id]))[0].n).toBe(0);
    }
    expect((await ds.query(`SELECT count(*)::int AS n FROM notifications WHERE user_id=$1`, [c.user.id]))[0].n).toBe(0);

    // Hồ sơ ứng tuyển: NTD vẫn thấy dòng hồ sơ (đã rút), không còn CV/thư; lịch sử ghi lý do
    const [a] = await ds.query(`SELECT status, cover_letter, cv_title FROM applications WHERE id=$1`, [c.applicationId]);
    expect(a).toEqual({ status: 'WITHDRAWN', cover_letter: null, cv_title: 'CV đã xóa' });
    const [h] = await ds.query(`SELECT to_status, note FROM application_status_history WHERE application_id=$1 ORDER BY id DESC LIMIT 1`, [c.applicationId]);
    expect(h).toEqual({ to_status: 'WITHDRAWN', note: 'Ứng viên đã xóa tài khoản' });
    const cvDownload = await http().get(`/api/v1/employer/applications/${c.applicationId}/cv`).set(bearer(emp.accessToken));
    expect(cvDownload.status).toBe(404);

    // Đánh giá bị gỡ và điểm công ty được tính lại
    const [after] = await ds.query(`SELECT rating_count FROM companies WHERE id=$1`, [companyId]);
    expect(after.rating_count).toBe(before.rating_count - 1);

    // Email cũ đăng ký lại được (tài khoản mới hoàn toàn)
    const again = await http().post('/api/v1/auth/register').send({ email: c.user.email, password: DEFAULT_PASSWORD, role: 'CANDIDATE', fullName: 'Người mới' });
    expect(again.status).toBe(201);
  });

  it('nhà tuyển dụng xóa tài khoản → rời công ty, tin đang tuyển bị đóng, công ty vẫn còn', async () => {
    const { emp: e2, companyId: cid } = await verifiedEmployer(app, admin, 'Công ty sẽ mất chủ');
    const job = await publishedJob(app, e2, admin, jobBody(catId));
    const res = await http().delete('/api/v1/account').set(bearer(e2.accessToken)).send({ password: DEFAULT_PASSWORD });
    expect(res.status).toBe(204);
    expect((await ds.query(`SELECT count(*)::int AS n FROM company_members WHERE company_id=$1`, [cid]))[0].n).toBe(0);
    expect((await ds.query(`SELECT status FROM jobs WHERE id=$1`, [job.id]))[0].status).toBe('CLOSED');
    expect((await ds.query(`SELECT deleted_at FROM companies WHERE id=$1`, [cid]))[0].deleted_at).toBeNull();
  });

  it('admin không tự xóa được → 403', async () => {
    const res = await http().delete('/api/v1/account').set(bearer(admin.accessToken)).send({ password: DEFAULT_PASSWORD });
    expect(res.status).toBe(403);
  });

  it('thiếu mật khẩu → 400', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    expect((await http().delete('/api/v1/account').set(bearer(c.accessToken)).send({})).status).toBe(400);
  });
});
