import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { MB, pdfBuffer, pngBuffer } from './utils/fixtures.js';
import { createTestApp } from './utils/test-app.js';

describe('Hồ sơ ứng viên (e2e)', () => {
  let app: INestApplication;
  let cand: LoggedIn;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    await resetDb(app.get(DataSource));
    cand = await registerAndLogin(app, UserRole.CANDIDATE);
  });
  afterAll(async () => {
    await app.close();
  });

  it('sau khi đăng ký đã có hồ sơ với họ tên', async () => {
    const res = await http().get('/api/v1/candidates/me').set(bearer(cand.accessToken));
    expect(res.status).toBe(200);
    expect(res.body.fullName).toMatch(/^Test CANDIDATE/);
    expect(res.body.openToWork).toBe(true);
    expect(res.body.email).toBe(cand.user.email);
  });

  it('cập nhật hợp lệ', async () => {
    const res = await http()
      .patch('/api/v1/candidates/me')
      .set(bearer(cand.accessToken))
      .send({
        fullName: 'Nguyễn Phú Huy',
        phone: '0912345678',
        gender: 'MALE',
        dob: '2004-05-20',
        headline: 'Fullstack Developer',
        provinceId: 1,
        yearsExp: 1,
        desiredSalary: 15000000,
        openToWork: false,
      });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ fullName: 'Nguyễn Phú Huy', phone: '0912345678', provinceId: 1, openToWork: false });
    const me = await http().get('/api/v1/auth/me').set(bearer(cand.accessToken));
    expect(me.body.fullName).toBe('Nguyễn Phú Huy'); // đồng bộ sang users.full_name
  });

  it('số điện thoại sai định dạng → 400', async () => {
    const res = await http().patch('/api/v1/candidates/me').set(bearer(cand.accessToken)).send({ phone: '12345' });
    expect(res.status).toBe(400);
  });

  it('phường không thuộc tỉnh → 400', async () => {
    const ds = app.get(DataSource);
    const [w] = await ds.query(`SELECT id FROM wards WHERE province_id = 79 LIMIT 1`);
    const res = await http()
      .patch('/api/v1/candidates/me')
      .set(bearer(cand.accessToken))
      .send({ provinceId: 1, wardId: w.id });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Phường/xã không thuộc tỉnh/thành đã chọn');
  });

  it('upload avatar PNG → 200 và tải lại được ảnh', async () => {
    const res = await http()
      .post('/api/v1/candidates/me/avatar')
      .set(bearer(cand.accessToken))
      .attach('file', pngBuffer(500), 'avatar.png');
    expect(res.status).toBe(200);
    expect(res.body.avatarUrl).toMatch(/^\/uploads\/avatar\/.+\.png$/);
    const img = await http().get(res.body.avatarUrl);
    expect(img.status).toBe(200);
  });

  it('xóa avatar → avatarUrl null, file cũ bị xóa', async () => {
    const up = await http().post('/api/v1/candidates/me/avatar').set(bearer(cand.accessToken)).attach('file', pngBuffer(500), 'a.png');
    const res = await http().delete('/api/v1/candidates/me/avatar').set(bearer(cand.accessToken));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ avatarUrl: null });
    expect((await http().get(up.body.avatarUrl)).status).toBe(404);
    expect((await http().get('/api/v1/candidates/me').set(bearer(cand.accessToken))).body.avatarUrl).toBeNull();
  });

  it('avatar là PDF → 400', async () => {
    const res = await http()
      .post('/api/v1/candidates/me/avatar')
      .set(bearer(cand.accessToken))
      .attach('file', pdfBuffer(), 'a.png');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Ảnh chỉ chấp nhận JPG, PNG, WebP');
  });

  it('avatar 3 MB → 400 "Ảnh tối đa 2 MB"', async () => {
    const res = await http()
      .post('/api/v1/candidates/me/avatar')
      .set(bearer(cand.accessToken))
      .attach('file', pngBuffer(3 * MB), 'big.png');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Ảnh tối đa 2 MB');
  });

  it('không gửi file → 400', async () => {
    const res = await http().post('/api/v1/candidates/me/avatar').set(bearer(cand.accessToken));
    expect(res.status).toBe(400);
  });

  it('thư mục CV không được phục vụ công khai', async () => {
    const res = await http().get('/uploads/cv/2026/11/x.pdf');
    expect(res.status).toBe(404);
  });

  it('nhà tuyển dụng gọi → 403', async () => {
    const emp = await registerAndLogin(app, UserRole.EMPLOYER);
    const res = await http().get('/api/v1/candidates/me').set(bearer(emp.accessToken));
    expect(res.status).toBe(403);
  });
});
