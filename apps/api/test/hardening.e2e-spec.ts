import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { hasNonAscii } from '../src/common/utils/text.js';
import { MailService } from '../src/modules/mail/mail.service.js';
import { bearer, refreshCookieOf, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { createTestApp } from './utils/test-app.js';

const HUGE = 99999999999;
const isVietnamese = (s: string) => hasNonAscii(s);

describe('Gia cố sau review (e2e)', () => {
  let app: INestApplication;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let cand: LoggedIn;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    await resetDb(app.get(DataSource));
    admin = await registerAndLogin(app, UserRole.ADMIN);
    emp = await registerAndLogin(app, UserRole.EMPLOYER);
    cand = await registerAndLogin(app, UserRole.CANDIDATE);
  });
  afterAll(async () => {
    await app.close();
  });

  describe('Số nguyên quá lớn → 400, không bao giờ 500', () => {
    it('query công khai: salaryMin, categoryId', async () => {
      expect((await http().get(`/api/v1/jobs?salaryMin=${HUGE}`)).status).toBe(400);
      expect((await http().get(`/api/v1/jobs?categoryId=${HUGE}`)).status).toBe(400);
    });
    it('id trên đường dẫn', async () => {
      expect((await http().get(`/api/v1/admin/jobs/${HUGE}`).set(bearer(admin.accessToken))).status).toBe(400);
      expect((await http().put(`/api/v1/saved-jobs/${HUGE}`).set(bearer(cand.accessToken))).status).toBe(400);
    });
    it('id trong body', async () => {
      const res = await http().post('/api/v1/applications').set(bearer(cand.accessToken)).send({ jobId: HUGE, cvId: 1 });
      expect(res.status).toBe(400);
    });
  });

  describe('Thông báo lỗi luôn bằng tiếng Việt', () => {
    it('tham số lặp q=a&q=b', async () => {
      const res = await http().get('/api/v1/jobs?q=a&q=b');
      expect(res.status).toBe(400);
      expect(isVietnamese(res.body.message)).toBe(true);
    });
    it('id không phải số', async () => {
      const res = await http().get('/api/v1/admin/jobs/abc').set(bearer(admin.accessToken));
      expect(res.status).toBe(400);
      expect(isVietnamese(res.body.message)).toBe(true);
    });
    it('đường dẫn mã hóa sai', async () => {
      const res = await http().get('/api/v1/jobs/%E0%A4%A');
      expect(res.status).toBe(400);
      expect(isVietnamese(res.body.message)).toBe(true);
    });
    it('body rỗng khi tạo tin → mọi lỗi chi tiết đều tiếng Việt', async () => {
      const res = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send({});
      expect(res.status).toBe(400);
      expect(isVietnamese(res.body.message)).toBe(true);
      for (const d of res.body.details as string[]) expect(isVietnamese(d)).toBe(true);
    });
  });

  describe('Refresh token đồng thời', () => {
    it('2 lần refresh cùng lúc bằng 1 cookie (2 tab) → CẢ HAI thành công, cả 2 cookie mới đều dùng tiếp được', async () => {
      const u = await registerAndLogin(app, UserRole.CANDIDATE);
      const [a, b] = await Promise.all([
        http().post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie),
        http().post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie),
      ]);
      expect([a.status, b.status]).toEqual([200, 200]);
      for (const r of [a, b]) {
        expect((await http().post('/api/v1/auth/refresh').set('Cookie', refreshCookieOf(r))).status).toBe(200);
      }
    });

    it('response làm mới bị mất (F5 liên tục, mạng chập) → dùng lại cookie cũ trong 20 giây vẫn giữ phiên', async () => {
      const u = await registerAndLogin(app, UserRole.CANDIDATE);
      expect((await http().post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie)).status).toBe(200); // trình duyệt không nhận được response này
      const retry = await http().post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie);
      expect(retry.status).toBe(200);
      expect(retry.body.accessToken).toEqual(expect.any(String));
    });

    it('đã đăng xuất mà phát lại cookie cũ vừa xoay (trong 20 giây) → 401, không vượt được đăng xuất', async () => {
      const u = await registerAndLogin(app, UserRole.CANDIDATE);
      const r1 = await http().post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie);
      expect((await http().post('/api/v1/auth/logout').set('Cookie', refreshCookieOf(r1))).status).toBe(204);
      expect((await http().post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie)).status).toBe(401);
    });

    it('token "anh em" sinh ra trong 20 giây cũng chết khi đăng xuất (không có phiên nào sống sót qua đăng xuất)', async () => {
      const u = await registerAndLogin(app, UserRole.CANDIDATE);
      const t2 = await http().post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie); // trình duyệt của chủ
      const t3 = await http().post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie); // kẻ cầm token cũ, trong 20 giây
      expect([t2.status, t3.status]).toEqual([200, 200]);
      expect((await http().post('/api/v1/auth/logout').set('Cookie', refreshCookieOf(t2))).status).toBe(204);
      expect((await http().post('/api/v1/auth/refresh').set('Cookie', refreshCookieOf(t3))).status).toBe(401);
    });

    it('dùng lại token cũ (ngoài cửa sổ đồng thời) → thu hồi MỌI phiên của user (cả thiết bị khác)', async () => {
      const u = await registerAndLogin(app, UserRole.CANDIDATE);
      const other = await http().post('/api/v1/auth/login').send({ email: u.user.email, password: 'Matkhau123' });
      const otherCookie = refreshCookieOf(other);
      const r1 = await http().post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie);
      expect(r1.status).toBe(200);
      // đẩy thời điểm thu hồi về quá khứ để vượt cửa sổ "refresh đồng thời"
      await app.get(DataSource).query(`UPDATE refresh_tokens SET revoked_at = now() - interval '5 minutes' WHERE revoked_at IS NOT NULL`);
      const reuse = await http().post('/api/v1/auth/refresh').set('Cookie', u.refreshCookie);
      expect(reuse.status).toBe(401);
      expect((await http().post('/api/v1/auth/refresh').set('Cookie', otherCookie)).status).toBe(401);
    });
  });

  describe('Giới hạn gửi mail', () => {
    it('forgot-password quá 3 lần / 15 phút cho 1 email → 429, chỉ gửi 3 mail', async () => {
      const mail = app.get(MailService);
      mail.outbox.length = 0;
      const codes: number[] = [];
      for (let i = 0; i < 4; i++) {
        codes.push((await http().post('/api/v1/auth/forgot-password').send({ email: cand.user.email })).status);
      }
      expect(codes).toEqual([204, 204, 204, 429]);
      expect(mail.outbox).toHaveLength(3);
    });
    it('email không tồn tại cũng bị giới hạn như nhau (không lộ email)', async () => {
      const codes: number[] = [];
      for (let i = 0; i < 4; i++) {
        codes.push((await http().post('/api/v1/auth/forgot-password').send({ email: 'khongco@test.vn' })).status);
      }
      expect(codes).toEqual([204, 204, 204, 429]);
    });
  });
});
