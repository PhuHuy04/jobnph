import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

// Bật khóa demo trước khi AppModule được import (ConfigModule đọc biến môi trường lúc import).
vi.hoisted(() => {
  process.env.DEMO_LOCK = 'true';
});

describe('Khóa tài khoản demo (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let admin: LoggedIn;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    admin = await registerAndLogin(app, UserRole.ADMIN);
  });

  afterAll(async () => {
    delete process.env.DEMO_LOCK;
    await app.close();
  });

  it('NTD demo không sửa được trang công ty; NTD thật vẫn sửa được', async () => {
    const demo = await registerAndLogin(app, UserRole.EMPLOYER, {
      email: 'ntd9@jobnph.local',
    });
    const c = await http()
      .post('/api/v1/companies')
      .set(bearer(demo.accessToken))
      .send({
        taxCode: '0199999999',
        name: 'Công ty Demo',
        addresses: [{ provinceId: 1, addressDetail: 'Demo' }],
      });
    expect(c.status).toBe(201);

    for (const req of [
      http()
        .patch('/api/v1/companies/mine')
        .send({ website: 'https://spam.example' }),
      http()
        .put('/api/v1/companies/mine/addresses')
        .send({ addresses: [{ provinceId: 1, addressDetail: 'X' }] }),
      http().post('/api/v1/companies/mine/logo'),
      http().post('/api/v1/companies/mine/cover'),
      http().delete('/api/v1/companies/mine/logo'),
      http().delete('/api/v1/companies/mine/cover'),
    ]) {
      const res = await req.set(bearer(demo.accessToken));
      expect(res.status).toBe(403);
      expect(res.body.message).toContain('Tài khoản demo');
    }

    const { emp } = await verifiedEmployer(app, admin);
    const ok = await http()
      .patch('/api/v1/companies/mine')
      .set(bearer(emp.accessToken))
      .send({ website: 'https://that.example' });
    expect(ok.status).toBe(200);
  });

  it('Ứng viên demo (cả đuôi .demo.jobnph.local) không viết được đánh giá hay đổi ảnh đại diện', async () => {
    const { companyId } = await verifiedEmployer(app, admin);
    for (const email of ['uv9@jobnph.local', 'ungvien99@demo.jobnph.local']) {
      const uv = await registerAndLogin(app, UserRole.CANDIDATE, { email });
      const r = await http()
        .post(`/api/v1/companies/${companyId}/reviews`)
        .set(bearer(uv.accessToken))
        .send({
          rating: 1,
          title: 'Nội dung xấu',
          pros: 'Không có gì để khen cả',
          cons: 'Không có gì để chê cả',
          isAnonymous: true,
        });
      expect(r.status).toBe(403);
      const a = await http()
        .post('/api/v1/candidates/me/avatar')
        .set(bearer(uv.accessToken));
      expect(a.status).toBe(403);
    }
    // Đọc và các thao tác khác vẫn bình thường
    const uv = await registerAndLogin(app, UserRole.CANDIDATE, {
      email: 'uv8@jobnph.local',
    });
    expect(
      (await http().get('/api/v1/candidates/me').set(bearer(uv.accessToken)))
        .status,
    ).toBe(200);
  });
});
