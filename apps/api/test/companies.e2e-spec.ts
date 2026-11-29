import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { MailService } from '../src/modules/mail/mail.service.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { pngBuffer } from './utils/fixtures.js';
import { createTestApp } from './utils/test-app.js';

const companyBody = (tax: string, name = 'Công ty TNHH Phần mềm NPH') => ({
  taxCode: tax,
  name,
  size: '50-199',
  website: 'https://nph.vn',
  email: 'hr@nph.vn',
  phone: '0241234567',
  description: '<p>Chúng tôi <strong>tuyển</strong> nhân tài</p><script>alert(1)</script>',
  addresses: [{ provinceId: 1, addressDetail: 'Số 1 Cầu Giấy' }],
});

describe('Công ty (e2e)', () => {
  let app: INestApplication;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let companyId: number;
  let slug: string;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    await resetDb(app.get(DataSource));
    admin = await registerAndLogin(app, UserRole.ADMIN);
    emp = await registerAndLogin(app, UserRole.EMPLOYER);
  });
  afterAll(async () => {
    await app.close();
  });

  it('NTD chưa xác minh email → 403', async () => {
    const e = await registerAndLogin(app, UserRole.EMPLOYER, { verified: false });
    const res = await http().post('/api/v1/companies').set(bearer(e.accessToken)).send(companyBody('0100000001'));
    expect(res.status).toBe(403);
  });

  it('MST sai định dạng → 400', async () => {
    const res = await http().post('/api/v1/companies').set(bearer(emp.accessToken)).send(companyBody('12AB'));
    expect(res.status).toBe(400);
  });

  it('tạo công ty → PENDING, slug từ tên, mô tả đã lọc script', async () => {
    const res = await http().post('/api/v1/companies').set(bearer(emp.accessToken)).send(companyBody('0101234567'));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ verifyStatus: 'PENDING', slug: 'cong-ty-tnhh-phan-mem-nph', myRole: 'OWNER' });
    expect(res.body.description).toBe('<p>Chúng tôi <strong>tuyển</strong> nhân tài</p>');
    expect(res.body.addresses).toHaveLength(1);
    expect(res.body.addresses[0].provinceName).toBe('Thành phố Hà Nội');
    companyId = res.body.id;
    slug = res.body.slug;
  });

  it('tạo lần 2 → 409', async () => {
    const res = await http().post('/api/v1/companies').set(bearer(emp.accessToken)).send(companyBody('0109999999'));
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Bạn đã có hồ sơ công ty');
  });

  it('MST trùng với công ty khác → 409', async () => {
    const e2 = await registerAndLogin(app, UserRole.EMPLOYER);
    const res = await http().post('/api/v1/companies').set(bearer(e2.accessToken)).send(companyBody('0101234567', 'Khác'));
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Mã số thuế đã được đăng ký');
  });

  it('trang công khai khi chưa duyệt → 404, không có trong danh sách', async () => {
    expect((await http().get(`/api/v1/companies/${slug}`)).status).toBe(404);
    const list = await http().get('/api/v1/companies');
    expect(list.body.items).toHaveLength(0);
  });

  it('upload logo', async () => {
    const res = await http()
      .post('/api/v1/companies/mine/logo')
      .set(bearer(emp.accessToken))
      .attach('file', pngBuffer(300), 'logo.png');
    expect(res.status).toBe(200);
    expect(res.body.logoUrl).toMatch(/^\/uploads\/logo\//);
  });

  it('xóa logo / ảnh bìa → về mặc định (null), file cũ bị xóa; xóa lần nữa vẫn 200', async () => {
    const up = await http().post('/api/v1/companies/mine/cover').set(bearer(emp.accessToken)).attach('file', pngBuffer(300), 'cover.png');
    expect((await http().get(up.body.coverUrl)).status).toBe(200);
    for (const kind of ['logo', 'cover'] as const) {
      const res = await http().delete(`/api/v1/companies/mine/${kind}`).set(bearer(emp.accessToken));
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ [`${kind}Url`]: null });
      expect((await http().delete(`/api/v1/companies/mine/${kind}`).set(bearer(emp.accessToken))).status).toBe(200);
    }
    expect((await http().get(up.body.coverUrl)).status).toBe(404);
    const mine = await http().get('/api/v1/companies/mine').set(bearer(emp.accessToken));
    expect(mine.body.logoUrl).toBeNull();
    expect(mine.body.coverUrl).toBeNull();
    // Tải logo lại để các bước sau giữ nguyên như cũ
    await http().post('/api/v1/companies/mine/logo').set(bearer(emp.accessToken)).attach('file', pngBuffer(300), 'logo.png');
  });

  it('admin xem danh sách chờ duyệt, verify → công khai 200 + mail cho OWNER', async () => {
    const mail = app.get(MailService);
    mail.outbox.length = 0;
    const pending = await http().get('/api/v1/admin/companies?status=PENDING').set(bearer(admin.accessToken));
    expect(pending.body.items.map((c: { id: number }) => c.id)).toContain(companyId);
    const res = await http().post(`/api/v1/admin/companies/${companyId}/verify`).set(bearer(admin.accessToken));
    expect(res.status).toBe(200);
    expect(res.body.verifyStatus).toBe('VERIFIED');
    expect(mail.outbox.at(-1)!.to).toBe(emp.user.email);
    const pub = await http().get(`/api/v1/companies/${slug}`);
    expect(pub.status).toBe(200);
    expect(pub.body).toMatchObject({ name: 'Công ty TNHH Phần mềm NPH', openJobCount: 0 });
    expect(pub.body.taxCode).toBeUndefined(); // không lộ MST ra trang công khai
    const list = await http().get('/api/v1/companies?q=phan mem');
    expect(list.body.items.map((c: { id: number }) => c.id)).toContain(companyId);
  });

  it('verify lần nữa → 409', async () => {
    const res = await http().post(`/api/v1/admin/companies/${companyId}/verify`).set(bearer(admin.accessToken));
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Công ty không ở trạng thái chờ duyệt');
  });

  it('VERIFIED mà đổi tên → về PENDING', async () => {
    const res = await http().patch('/api/v1/companies/mine').set(bearer(emp.accessToken)).send({ name: 'NPH Software JSC' });
    expect(res.status).toBe(200);
    expect(res.body.verifyStatus).toBe('PENDING');
  });

  it('reject thiếu lý do → 400; reject → NTD sửa → về PENDING, xóa lý do', async () => {
    const bad = await http().post(`/api/v1/admin/companies/${companyId}/reject`).set(bearer(admin.accessToken)).send({ reason: 'ngắn' });
    expect(bad.status).toBe(400);
    const rej = await http()
      .post(`/api/v1/admin/companies/${companyId}/reject`)
      .set(bearer(admin.accessToken))
      .send({ reason: 'Thông tin mã số thuế chưa khớp giấy phép' });
    expect(rej.status).toBe(200);
    const mine = await http().get('/api/v1/companies/mine').set(bearer(emp.accessToken));
    expect(mine.body).toMatchObject({ verifyStatus: 'REJECTED', rejectReason: 'Thông tin mã số thuế chưa khớp giấy phép' });
    const upd = await http().patch('/api/v1/companies/mine').set(bearer(emp.accessToken)).send({ website: 'https://nph.com.vn' });
    expect(upd.body).toMatchObject({ verifyStatus: 'PENDING', rejectReason: null });
  });

  it('thay danh sách địa chỉ (1–10), phường sai tỉnh → 400', async () => {
    const ds = app.get(DataSource);
    const [w79] = await ds.query(`SELECT id FROM wards WHERE province_id = 79 LIMIT 1`);
    const bad = await http()
      .put('/api/v1/companies/mine/addresses')
      .set(bearer(emp.accessToken))
      .send({ addresses: [{ provinceId: 1, wardId: w79.id, addressDetail: 'x' }] });
    expect(bad.status).toBe(400);
    const empty = await http().put('/api/v1/companies/mine/addresses').set(bearer(emp.accessToken)).send({ addresses: [] });
    expect(empty.status).toBe(400);
    const ok = await http()
      .put('/api/v1/companies/mine/addresses')
      .set(bearer(emp.accessToken))
      .send({
        addresses: [
          { provinceId: 79, wardId: w79.id, addressDetail: 'Tầng 5, 10 Nguyễn Huệ' },
          { provinceId: 48, addressDetail: 'Đà Nẵng' },
        ],
      });
    expect(ok.status).toBe(200);
    expect(ok.body.addresses).toHaveLength(2);
  });

  it('ứng viên gọi /companies/mine → 403; NTD chưa có công ty → 404', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    expect((await http().get('/api/v1/companies/mine').set(bearer(c.accessToken))).status).toBe(403);
    const e3 = await registerAndLogin(app, UserRole.EMPLOYER);
    const res = await http().get('/api/v1/companies/mine').set(bearer(e3.accessToken));
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Bạn chưa có hồ sơ công ty');
  });
});
