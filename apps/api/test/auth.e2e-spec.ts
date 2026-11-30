import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole, UserStatus } from '../src/common/enums.js';
import { MailService } from '../src/modules/mail/mail.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import { UsersService } from '../src/modules/users/users.service.js';
import { bearer, refreshCookieOf, registerAndLogin } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { createUser, DEFAULT_PASSWORD } from './utils/factories.js';
import { createTestApp } from './utils/test-app.js';

describe('Xác thực & phân quyền (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let mail: MailService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    mail = app.get(MailService);
    await resetDb(ds);
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    mail.outbox.length = 0;
  });

  const tokenFromMail = () => {
    const m = mail.outbox.at(-1)!.html.match(/token=([A-Za-z0-9_-]+)/);
    return m![1];
  };

  describe('Đăng ký', () => {
    it('thành công → 201 và gửi mail xác minh', async () => {
      const res = await http()
        .post('/api/v1/auth/register')
        .send({ email: 'Moi@Test.vn', password: 'Abcdefg1', role: 'CANDIDATE', fullName: 'Ứng Viên' });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ email: 'moi@test.vn', role: 'CANDIDATE' });
      expect(mail.outbox).toHaveLength(1);
      expect(mail.outbox[0].to).toBe('moi@test.vn');
      expect(mail.outbox[0].html).toContain('xac-minh-email?token=');
    });

    it('email trùng (khác hoa thường) → 409', async () => {
      const res = await http()
        .post('/api/v1/auth/register')
        .send({ email: 'MOI@test.vn', password: 'Abcdefg1', role: 'CANDIDATE', fullName: 'X Y' });
      expect(res.status).toBe(409);
    });

    it('mật khẩu không có số → 400', async () => {
      const res = await http()
        .post('/api/v1/auth/register')
        .send({ email: 'a1@test.vn', password: 'abcdefgh', role: 'CANDIDATE', fullName: 'X Y' });
      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Mật khẩu');
    });

    it('role ADMIN → 400', async () => {
      const res = await http()
        .post('/api/v1/auth/register')
        .send({ email: 'a2@test.vn', password: 'Abcdefg1', role: 'ADMIN', fullName: 'X Y' });
      expect(res.status).toBe(400);
    });
  });

  describe('Đăng nhập & refresh token', () => {
    it('đăng nhập đúng → accessToken + cookie HttpOnly, Path=/api/v1/auth', async () => {
      const u = await createUser(ds);
      const res = await http().post('/api/v1/auth/login').send({ email: u.email, password: u.password });
      expect(res.status).toBe(200);
      expect(typeof res.body.accessToken).toBe('string');
      expect(res.body.user).toMatchObject({ id: u.id, email: u.email, emailVerified: true });
      const cookie = (res.headers['set-cookie'] as unknown as string[]).find((c) =>
        c.startsWith('refresh_token='),
      )!;
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('Path=/api/v1/auth');
      expect(cookie).toContain('SameSite=Lax');
    });

    it('sai mật khẩu → 401', async () => {
      const u = await createUser(ds);
      const res = await http().post('/api/v1/auth/login').send({ email: u.email, password: 'Sai12345' });
      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Email hoặc mật khẩu không đúng');
    });

    it('tài khoản bị khóa → 403', async () => {
      const u = await createUser(ds, { status: UserStatus.LOCKED });
      const res = await http().post('/api/v1/auth/login').send({ email: u.email, password: u.password });
      expect(res.status).toBe(403);
      expect(res.body.message).toBe('Tài khoản đã bị khóa');
    });

    it('refresh → token mới khác token cũ', async () => {
      const a = await registerAndLogin(app, UserRole.CANDIDATE);
      const res = await http().post('/api/v1/auth/refresh').set('Cookie', a.refreshCookie);
      expect(res.status).toBe(200);
      expect(refreshCookieOf(res)).not.toBe(a.refreshCookie);
      expect(typeof res.body.accessToken).toBe('string');
    });

    it('dùng lại cookie cũ → 401 và cookie mới cũng bị thu hồi', async () => {
      const a = await registerAndLogin(app, UserRole.CANDIDATE);
      const r1 = await http().post('/api/v1/auth/refresh').set('Cookie', a.refreshCookie);
      const newCookie = refreshCookieOf(r1);
      // vượt cửa sổ 20 giây dành cho refresh đồng thời (nhiều tab) → đây là dùng lại thật sự
      await ds.query(`UPDATE refresh_tokens SET revoked_at = now() - interval '5 minutes' WHERE revoked_at IS NOT NULL`);
      const reuse = await http().post('/api/v1/auth/refresh').set('Cookie', a.refreshCookie);
      expect(reuse.status).toBe(401);
      const after = await http().post('/api/v1/auth/refresh').set('Cookie', newCookie);
      expect(after.status).toBe(401);
    });

    it('logout → refresh bằng cookie đó bị 401', async () => {
      const a = await registerAndLogin(app, UserRole.CANDIDATE);
      const out = await http().post('/api/v1/auth/logout').set('Cookie', a.refreshCookie);
      expect(out.status).toBe(204);
      const res = await http().post('/api/v1/auth/refresh').set('Cookie', a.refreshCookie);
      expect(res.status).toBe(401);
    });

    it('refresh không có cookie → 401', async () => {
      const res = await http().post('/api/v1/auth/refresh');
      expect(res.status).toBe(401);
    });

    describe('POST /auth/session (khôi phục phiên khi tải trang)', () => {
      it('không có cookie → 200 null (khách: không phải lỗi)', async () => {
        const res = await http().post('/api/v1/auth/session');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ accessToken: null, user: null });
      });

      it('cookie hợp lệ → phiên mới + cookie xoay vòng, cookie mới dùng tiếp được', async () => {
        const a = await registerAndLogin(app, UserRole.CANDIDATE);
        const res = await http().post('/api/v1/auth/session').set('Cookie', a.refreshCookie);
        expect(res.status).toBe(200);
        expect(res.body.user.email).toBe(a.user.email);
        expect(typeof res.body.accessToken).toBe('string');
        const next = refreshCookieOf(res);
        expect(next).not.toBe(a.refreshCookie);
        expect((await http().post('/api/v1/auth/session').set('Cookie', next)).body.user.email).toBe(a.user.email);
      });

      it('cookie đã đăng xuất → 200 null và xóa cookie', async () => {
        const a = await registerAndLogin(app, UserRole.CANDIDATE);
        await http().post('/api/v1/auth/logout').set('Cookie', a.refreshCookie);
        const res = await http().post('/api/v1/auth/session').set('Cookie', a.refreshCookie);
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ accessToken: null, user: null });
        expect(String(res.headers['set-cookie'])).toMatch(/refresh_token=;/);
      });
    });

    it('sai mật khẩu 5 lần → lần thứ 6 bị 429 (kể cả đúng mật khẩu)', async () => {
      const u = await createUser(ds);
      for (let i = 0; i < 5; i++) {
        const r = await http().post('/api/v1/auth/login').send({ email: u.email, password: 'Sai12345' });
        expect(r.status).toBe(401);
      }
      const res = await http().post('/api/v1/auth/login').send({ email: u.email, password: u.password });
      expect(res.status).toBe(429);
    });

    it('đăng nhập đúng reset bộ đếm sai', async () => {
      const u = await createUser(ds);
      for (let i = 0; i < 4; i++) {
        await http().post('/api/v1/auth/login').send({ email: u.email, password: 'Sai12345' });
      }
      expect((await http().post('/api/v1/auth/login').send({ email: u.email, password: u.password })).status).toBe(200);
      for (let i = 0; i < 4; i++) {
        await http().post('/api/v1/auth/login').send({ email: u.email, password: 'Sai12345' });
      }
      expect((await http().post('/api/v1/auth/login').send({ email: u.email, password: u.password })).status).toBe(200);
    });
  });

  describe('Xác minh email & mật khẩu', () => {
    it('verify-email đúng → emailVerified=true; dùng lại token → 400', async () => {
      const a = await registerAndLogin(app, UserRole.CANDIDATE, { verified: false });
      expect(mail.outbox.length).toBeGreaterThan(0);
      const token = tokenFromMail();
      const ok = await http().post('/api/v1/auth/verify-email').send({ token });
      expect(ok.status).toBe(200);
      const me = await http().get('/api/v1/auth/me').set(bearer(a.accessToken));
      expect(me.body.emailVerified).toBe(true);
      const again = await http().post('/api/v1/auth/verify-email').send({ token });
      expect(again.status).toBe(400);
      expect(again.body.message).toBe('Liên kết không hợp lệ hoặc đã hết hạn');
    });

    it('resend-verification gọi 2 lần liền → lần 2 bị 429', async () => {
      const a = await registerAndLogin(app, UserRole.CANDIDATE, { verified: false });
      const r1 = await http().post('/api/v1/auth/resend-verification').set(bearer(a.accessToken));
      expect(r1.status).toBe(204);
      const r2 = await http().post('/api/v1/auth/resend-verification').set(bearer(a.accessToken));
      expect(r2.status).toBe(429);
    });

    it('forgot-password với email không tồn tại → 204 và không gửi mail', async () => {
      const res = await http().post('/api/v1/auth/forgot-password').send({ email: 'khongco@test.vn' });
      expect(res.status).toBe(204);
      expect(mail.outbox).toHaveLength(0);
    });

    it('reset-password → đăng nhập bằng mật khẩu mới, mật khẩu cũ 401, refresh cũ bị thu hồi', async () => {
      const a = await registerAndLogin(app, UserRole.CANDIDATE);
      mail.outbox.length = 0; // bỏ mail xác minh lúc đăng ký
      await http().post('/api/v1/auth/forgot-password').send({ email: a.user.email });
      expect(mail.outbox).toHaveLength(1);
      expect(mail.outbox[0].html).toContain('dat-lai-mat-khau?token=');
      const token = tokenFromMail();
      const res = await http().post('/api/v1/auth/reset-password').send({ token, newPassword: 'MoiMoi123' });
      expect(res.status).toBe(204);
      const old = await http().post('/api/v1/auth/login').send({ email: a.user.email, password: DEFAULT_PASSWORD });
      expect(old.status).toBe(401);
      const neu = await http().post('/api/v1/auth/login').send({ email: a.user.email, password: 'MoiMoi123' });
      expect(neu.status).toBe(200);
      const r = await http().post('/api/v1/auth/refresh').set('Cookie', a.refreshCookie);
      expect(r.status).toBe(401);
    });
  });

  describe('Guard & phân quyền', () => {
    it('route cần đăng nhập mà thiếu token → 401', async () => {
      const res = await http().get('/api/v1/auth/me');
      expect(res.status).toBe(401);
    });

    it('token rác → 401', async () => {
      const res = await http().get('/api/v1/auth/me').set(bearer('abc.def.ghi'));
      expect(res.status).toBe(401);
    });

    it('@Roles(ADMIN) với token ứng viên → 403; với admin → 200', async () => {
      const c = await registerAndLogin(app, UserRole.CANDIDATE);
      expect((await http().get('/api/v1/admin/ping').set(bearer(c.accessToken))).status).toBe(403);
      const ad = await registerAndLogin(app, UserRole.ADMIN);
      expect((await http().get('/api/v1/admin/ping').set(bearer(ad.accessToken))).status).toBe(200);
    });

    it('[Review Focus 4] user vừa bị khóa → access token cũ bị 401 ngay', async () => {
      const a = await registerAndLogin(app, UserRole.CANDIDATE);
      expect((await http().get('/api/v1/auth/me').set(bearer(a.accessToken))).status).toBe(200);
      await app.get(UsersService).setStatus(a.user.id, UserStatus.LOCKED, null);
      const res = await http().get('/api/v1/auth/me').set(bearer(a.accessToken));
      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Tài khoản không khả dụng');
    });
  });

  it('purgeExpired xóa token đã hết hạn quá 1 ngày', async () => {
    const u = await createUser(ds);
    await ds.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at)
       VALUES ($1, 'cu', gen_random_uuid(), now() - interval '2 days')`,
      [u.id],
    );
    const n = await app.get(TokenService).purgeExpired();
    expect(n).toBeGreaterThanOrEqual(1);
    const [{ count }] = await ds.query(`SELECT count(*)::int AS count FROM refresh_tokens WHERE token_hash='cu'`);
    expect(count).toBe(0);
  });
});
