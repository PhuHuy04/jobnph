import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { createTestApp } from './utils/test-app.js';

describe('Thông báo (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let u: LoggedIn;
  let other: LoggedIn;
  const http = () => request(app.getHttpServer());
  const count = async (who: LoggedIn) =>
    (await http().get('/api/v1/notifications/unread-count').set(bearer(who.accessToken))).body.count as number;

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    u = await registerAndLogin(app, UserRole.CANDIDATE);
    other = await registerAndLogin(app, UserRole.CANDIDATE);
    const svc = app.get(NotificationsService);
    for (let i = 1; i <= 3; i++) {
      await svc.create(ds.manager, { userId: u.user.id, type: 'APPLICATION_STATUS', title: `TB ${i}`, body: 'Nội dung', link: '/ung-vien/viec-da-ung-tuyen' });
    }
  });
  afterAll(async () => {
    await app.close();
  });

  it('unread-count = 3, danh sách mới nhất trước', async () => {
    expect(await count(u)).toBe(3);
    const list = await http().get('/api/v1/notifications').set(bearer(u.accessToken));
    expect(list.body.items.map((n: { title: string }) => n.title)).toEqual(['TB 3', 'TB 2', 'TB 1']);
  });

  it('đánh dấu 1 cái đã đọc → còn 2; lọc unreadOnly', async () => {
    const list = await http().get('/api/v1/notifications').set(bearer(u.accessToken));
    const id = list.body.items[0].id;
    expect((await http().post(`/api/v1/notifications/${id}/read`).set(bearer(u.accessToken))).status).toBe(204);
    expect(await count(u)).toBe(2);
    const unread = await http().get('/api/v1/notifications?unreadOnly=true').set(bearer(u.accessToken));
    expect(unread.body.items).toHaveLength(2);
  });

  it('người khác đánh dấu thông báo của mình → 404', async () => {
    const list = await http().get('/api/v1/notifications').set(bearer(u.accessToken));
    const res = await http().post(`/api/v1/notifications/${list.body.items[1].id}/read`).set(bearer(other.accessToken));
    expect(res.status).toBe(404);
    expect(await count(u)).toBe(2);
  });

  it('read-all → 0', async () => {
    expect((await http().post('/api/v1/notifications/read-all').set(bearer(u.accessToken))).status).toBe(204);
    expect(await count(u)).toBe(0);
  });
});
