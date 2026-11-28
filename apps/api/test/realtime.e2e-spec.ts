import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { pdfBuffer } from './utils/fixtures.js';
import { createCategory, jobBody, publishedJob, verifiedEmployer } from './utils/scenario.js';
import { collect, connectSocket, sleep, until, waitReady } from './utils/socket.js';
import { createListeningApp } from './utils/test-app.js';

type Notif = { type: string; link: string | null; userId: number; title: string };

describe('Thông báo realtime (Socket.IO)', () => {
  let app: INestApplication;
  let url: string;
  let ds: DataSource;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let catId: number;
  const sockets: ReturnType<typeof connectSocket>[] = [];
  const http = () => request(app.getHttpServer());
  const open = async (token?: string) => {
    const s = connectSocket(url, token);
    sockets.push(s);
    return s;
  };

  const candidateApplied = async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    const cv = await http().post('/api/v1/cvs').set(bearer(c.accessToken)).field('title', 'CV').attach('file', pdfBuffer(), 'cv.pdf');
    const job = await publishedJob(app, emp, admin, jobBody(catId));
    const a = await http().post('/api/v1/applications').set(bearer(c.accessToken)).send({ jobId: job.id, cvId: cv.body.id });
    return { c, appId: a.body.id as number };
  };

  beforeAll(async () => {
    ({ app, url } = await createListeningApp());
    ds = app.get(DataSource);
    await resetDb(ds);
    admin = await registerAndLogin(app, UserRole.ADMIN);
    ({ emp } = await verifiedEmployer(app, admin));
    catId = (await createCategory(app, admin, 'Kế toán')).id;
  });
  afterEach(() => {
    sockets.splice(0).forEach((s) => s.disconnect());
  });
  afterAll(async () => {
    await app.close();
  });

  it('NTD mở hồ sơ (APPLIED→VIEWED) → ứng viên đang kết nối nhận "notification" đúng nội dung', async () => {
    const { c, appId } = await candidateApplied();
    const s = await open(c.accessToken);
    const got = collect<Notif>(s, 'notification');
    await waitReady(s);
    expect((await http().get(`/api/v1/employer/applications/${appId}`).set(bearer(emp.accessToken))).status).toBe(200);
    await until(() => got.length > 0);
    expect(got[0]).toMatchObject({ type: 'APPLICATION_STATUS', userId: c.user.id, link: `/ung-vien/viec-da-ung-tuyen/${appId}` });
  });

  it('NTD nhận "notification" APPLICATION_NEW khi có người ứng tuyển; người khác không nhận', async () => {
    const empSocket = await open(emp.accessToken);
    const empGot = collect<Notif>(empSocket, 'notification');
    const other = await registerAndLogin(app, UserRole.CANDIDATE);
    const otherSocket = await open(other.accessToken);
    const otherGot = collect<Notif>(otherSocket, 'notification');
    await Promise.all([waitReady(empSocket), waitReady(otherSocket)]);
    await candidateApplied();
    await until(() => empGot.some((n) => n.type === 'APPLICATION_NEW'));
    await sleep(200);
    expect(otherGot).toHaveLength(0);
  });

  it('transaction tạo thông báo rồi lỗi → rollback → KHÔNG có sự kiện', async () => {
    const u = await registerAndLogin(app, UserRole.CANDIDATE);
    const s = await open(u.accessToken);
    const got = collect<Notif>(s, 'notification');
    await waitReady(s);
    const notifications = app.get(NotificationsService);
    await expect(
      ds.transaction(async (m) => {
        await notifications.create(m, { userId: u.user.id, type: 'APPLICATION_STATUS', title: 'Không được gửi', body: 'x' });
        throw new Error('nghiệp vụ lỗi');
      }),
    ).rejects.toThrow('nghiệp vụ lỗi');
    await sleep(500);
    expect(got).toHaveLength(0);
    expect((await ds.query(`SELECT count(*)::int n FROM notifications WHERE user_id=$1`, [u.user.id]))[0].n).toBe(0);
  });

  it('thông báo tạo NGOÀI transaction → vẫn được đẩy', async () => {
    const u = await registerAndLogin(app, UserRole.CANDIDATE);
    const s = await open(u.accessToken);
    const got = collect<Notif>(s, 'notification');
    await waitReady(s);
    await app.get(NotificationsService).create(ds.manager, { userId: u.user.id, type: 'APPLICATION_STATUS', title: 'Ngoài transaction', body: 'x' });
    await until(() => got.length === 1);
    expect(got[0].title).toBe('Ngoài transaction');
  });

  it('token rác / thiếu token → nhận "error" và bị ngắt', async () => {
    for (const token of ['rac.rac.rac', undefined]) {
      const s = await open(token);
      const errors = collect<{ message: string }>(s, 'error');
      await until(() => errors.length > 0 && s.disconnected);
      expect(errors[0].message).toBe('Phiên đăng nhập không hợp lệ');
    }
  });

  it('admin khóa tài khoản → socket đang mở của người đó bị ngắt', async () => {
    const u = await registerAndLogin(app, UserRole.CANDIDATE);
    const s = await open(u.accessToken);
    await waitReady(s);
    expect((await http().post(`/api/v1/admin/users/${u.user.id}/lock`).set(bearer(admin.accessToken)).send({ reason: 'Vi phạm' })).status).toBe(200);
    await until(() => s.disconnected);
  });
});
