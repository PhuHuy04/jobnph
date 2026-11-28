import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { createCategory, jobBody, publishedJob, verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

describe('Theo dõi công ty (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let companyId: number;
  let catId: number;
  const http = () => request(app.getHttpServer());
  const follow = (who: LoggedIn, id = companyId) => http().put(`/api/v1/companies/${id}/follow`).set(bearer(who.accessToken));

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    admin = await registerAndLogin(app, UserRole.ADMIN);
    ({ emp, companyId } = await verifiedEmployer(app, admin, 'Công ty Theo Dõi'));
    catId = (await createCategory(app, admin, 'Marketing')).id;
  });
  afterAll(async () => {
    await app.close();
  });

  it('theo dõi 2 lần vẫn 1 bản ghi; /follows/mine + /ids; chi tiết công ty có followerCount; bỏ theo dõi', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    expect((await follow(c)).status).toBe(204);
    expect((await follow(c)).status).toBe(204);
    expect((await ds.query(`SELECT count(*)::int n FROM company_follows WHERE candidate_id=$1`, [c.user.id]))[0].n).toBe(1);
    expect((await http().get('/api/v1/follows/mine/ids').set(bearer(c.accessToken))).body).toEqual([companyId]);
    const mine = await http().get('/api/v1/follows/mine').set(bearer(c.accessToken));
    expect(mine.body.meta.total).toBe(1);
    expect(mine.body.items[0]).toMatchObject({ id: companyId, name: 'Công ty Theo Dõi', openJobCount: expect.any(Number), followedAt: expect.any(String) });
    const slug = (await ds.query(`SELECT slug FROM companies WHERE id=$1`, [companyId]))[0].slug;
    expect((await http().get(`/api/v1/companies/${slug}`)).body.followerCount).toBe(1);
    expect((await http().delete(`/api/v1/companies/${companyId}/follow`).set(bearer(c.accessToken))).status).toBe(204);
    expect((await http().get('/api/v1/follows/mine/ids').set(bearer(c.accessToken))).body).toEqual([]);
    expect((await http().get(`/api/v1/companies/${slug}`)).body.followerCount).toBe(0);
  });

  it('công ty không tồn tại / chưa xác minh → 404; NTD theo dõi → 403', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    expect((await follow(c, 999999)).status).toBe(404);
    expect((await follow(emp)).status).toBe(403);
  });

  it('admin duyệt tin → mọi người theo dõi nhận FOLLOWED_COMPANY_NEW_JOB (link /viec-lam/<slug>); người không theo dõi thì không', async () => {
    const f1 = await registerAndLogin(app, UserRole.CANDIDATE);
    const f2 = await registerAndLogin(app, UserRole.CANDIDATE);
    const outsider = await registerAndLogin(app, UserRole.CANDIDATE);
    await follow(f1);
    await follow(f2);
    const job = await publishedJob(app, emp, admin, jobBody(catId, { title: 'Chuyên viên Marketing' }));
    for (const u of [f1, f2]) {
      const rows = await ds.query(`SELECT title, body, link FROM notifications WHERE user_id=$1 AND type='FOLLOWED_COMPANY_NEW_JOB'`, [u.user.id]);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ link: `/viec-lam/${job.slug}`, title: 'Công ty bạn theo dõi có tin mới' });
      expect(rows[0].body).toContain('Chuyên viên Marketing');
    }
    expect((await ds.query(`SELECT count(*)::int n FROM notifications WHERE user_id=$1`, [outsider.user.id]))[0].n).toBe(0);
  });

  it('[review #3] tin đang đăng bị sửa trường quan trọng → duyệt lại → người theo dõi KHÔNG bị báo "tin mới" lần 2', async () => {
    const f = await registerAndLogin(app, UserRole.CANDIDATE);
    await follow(f);
    const job = await publishedJob(app, emp, admin, jobBody(catId, { title: 'Nhân viên kinh doanh khu vực' }));
    const count = async () =>
      (await ds.query(`SELECT count(*)::int n FROM notifications WHERE user_id=$1 AND type='FOLLOWED_COMPANY_NEW_JOB'`, [f.user.id]))[0].n as number;
    expect(await count()).toBe(1);
    const edit = await http().patch(`/api/v1/employer/jobs/${job.id}`).set(bearer(emp.accessToken)).send({ salaryMax: 30000000 });
    expect(edit.status).toBe(200);
    expect(edit.body.status).toBe('PENDING');
    expect((await http().post(`/api/v1/admin/jobs/${job.id}/approve`).set(bearer(admin.accessToken))).status).toBe(200);
    expect(await count()).toBe(1);
  });
});
