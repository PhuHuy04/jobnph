import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { createUser, DEFAULT_PASSWORD } from './utils/factories.js';
import { createTestApp } from './utils/test-app.js';

describe('Quản trị người dùng (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let admin: LoggedIn;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    admin = await registerAndLogin(app, UserRole.ADMIN);
    await createUser(ds, { email: 'nguyen.van.an@test.vn', fullName: 'Nguyễn Văn An' });
    await createUser(ds, { role: UserRole.EMPLOYER, email: 'hr@congty.vn', fullName: 'Trần Thị Bình' });
  });
  afterAll(async () => {
    await app.close();
  });

  it('lọc theo vai trò', async () => {
    const res = await http().get('/api/v1/admin/users?role=EMPLOYER').set(bearer(admin.accessToken));
    expect(res.status).toBe(200);
    expect(res.body.items.map((u: { email: string }) => u.email)).toEqual(['hr@congty.vn']);
    expect(res.body.items[0].passwordHash).toBeUndefined();
  });

  it('tìm theo tên không dấu và theo email', async () => {
    const byName = await http().get(`/api/v1/admin/users?q=${encodeURIComponent('nguyen van')}`).set(bearer(admin.accessToken));
    expect(byName.body.items.map((u: { email: string }) => u.email)).toEqual(['nguyen.van.an@test.vn']);
    const byEmail = await http().get('/api/v1/admin/users?q=congty').set(bearer(admin.accessToken));
    expect(byEmail.body.items.map((u: { email: string }) => u.email)).toEqual(['hr@congty.vn']);
  });

  it('khóa ứng viên → refresh 401, đăng nhập 403, lọc status=LOCKED thấy; mở khóa → đăng nhập lại được', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    const lock = await http()
      .post(`/api/v1/admin/users/${c.user.id}/lock`)
      .set(bearer(admin.accessToken))
      .send({ reason: 'Spam ứng tuyển hàng loạt' });
    expect(lock.status).toBe(200);
    expect(lock.body.status).toBe('LOCKED');
    expect((await http().post('/api/v1/auth/refresh').set('Cookie', c.refreshCookie)).status).toBe(401);
    expect((await http().post('/api/v1/auth/login').send({ email: c.user.email, password: DEFAULT_PASSWORD })).status).toBe(403);
    const locked = await http().get('/api/v1/admin/users?status=LOCKED').set(bearer(admin.accessToken));
    expect(locked.body.items.map((u: { id: number }) => u.id)).toContain(c.user.id);

    const unlock = await http().post(`/api/v1/admin/users/${c.user.id}/unlock`).set(bearer(admin.accessToken));
    expect(unlock.body.status).toBe('ACTIVE');
    expect((await http().post('/api/v1/auth/login').send({ email: c.user.email, password: DEFAULT_PASSWORD })).status).toBe(200);
  });

  it('khóa thiếu lý do → 400; khóa admin → 400; user không tồn tại → 404', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    expect((await http().post(`/api/v1/admin/users/${c.user.id}/lock`).set(bearer(admin.accessToken)).send({})).status).toBe(400);
    const other = await registerAndLogin(app, UserRole.ADMIN);
    const res = await http().post(`/api/v1/admin/users/${other.user.id}/lock`).set(bearer(admin.accessToken)).send({ reason: 'Thử khóa admin' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Không thể khóa tài khoản quản trị');
    expect((await http().post('/api/v1/admin/users/999999/lock').set(bearer(admin.accessToken)).send({ reason: 'Không tồn tại' })).status).toBe(404);
  });

  it('NTD gọi → 403', async () => {
    const e = await registerAndLogin(app, UserRole.EMPLOYER);
    expect((await http().get('/api/v1/admin/users').set(bearer(e.accessToken))).status).toBe(403);
  });
});
