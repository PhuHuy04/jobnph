import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { cvBuilderData, fakePdf, pdfBuffer } from './utils/fixtures.js';
import { createCategory, jobBody, publishedJob, verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

describe('CV tạo online (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let catId: number;
  const http = () => request(app.getHttpServer());
  const send = (
    req: request.Test,
    { data = cvBuilderData() as unknown, template = 'modern', title = 'CV Backend', file = pdfBuffer('CV online v1') }: { data?: unknown; template?: string; title?: string; file?: Buffer } = {},
  ) =>
    req.field('title', title).field('template', template).field('data', typeof data === 'string' ? data : JSON.stringify(data)).attach('file', file, 'cv.pdf');
  const create = (who: LoggedIn, opts?: Parameters<typeof send>[1]) => send(http().post('/api/v1/cvs/builder').set(bearer(who.accessToken)), opts);
  const put = (who: LoggedIn, id: number, opts?: Parameters<typeof send>[1]) => send(http().put(`/api/v1/cvs/${id}/builder`).set(bearer(who.accessToken)), opts);

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    admin = await registerAndLogin(app, UserRole.ADMIN);
    ({ emp } = await verifiedEmployer(app, admin));
    catId = (await createCategory(app, admin, 'Thiết kế')).id;
  });
  afterAll(async () => {
    await app.close();
  });

  it('tạo CV online → 201 BUILDER, CV đầu tiên là mặc định; GET /cvs/:id trả builderData đúng; tải file là PDF', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    const res = await create(c);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ type: 'BUILDER', template: 'modern', title: 'CV Backend', isDefault: true });
    const got = await http().get(`/api/v1/cvs/${res.body.id}`).set(bearer(c.accessToken));
    expect(got.status).toBe(200);
    expect(got.body.builderData).toEqual(cvBuilderData());
    const file = await http().get(`/api/v1/cvs/${res.body.id}/file`).set(bearer(c.accessToken)).buffer(true);
    expect(file.headers['content-type']).toContain('application/pdf');
    expect(file.body.subarray(0, 5).toString()).toBe('%PDF-');
    const other = await registerAndLogin(app, UserRole.CANDIDATE);
    expect((await http().get(`/api/v1/cvs/${res.body.id}`).set(bearer(other.accessToken))).status).toBe(404);
  });

  it('dữ liệu sai → 400 với thông báo tiếng Việt', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    const msg = async (opts: Parameters<typeof send>[1]) => {
      const r = await create(c, opts);
      expect(r.status).toBe(400);
      return JSON.stringify(r.body);
    };
    expect(await msg({ data: '{không phải json' })).toContain('Dữ liệu CV không hợp lệ');
    expect(await msg({ data: cvBuilderData({ experiences: [{ company: 'A', position: 'B', startDate: '2025-05', endDate: '2024-01', description: 'x' }] }) }))
      .toContain('Thời gian bắt đầu phải trước thời gian kết thúc');
    expect(await msg({ data: cvBuilderData({ skills: [{ name: 'Go', level: 6 }] }) })).toContain('Mức kỹ năng từ 1 đến 5');
    expect(await msg({ data: cvBuilderData({ personal: { fullName: 'A', email: 'x@y.vn' } }) })).toContain('Họ tên từ 2 đến 100 ký tự');
    expect(await msg({ data: cvBuilderData({ personal: { fullName: 'Nguyễn A', email: 'khong-phai-email' } }) })).toContain('Email không hợp lệ');
    expect(await msg({ data: cvBuilderData({ hacker: true }) })).toContain('hacker');
    expect(await msg({ template: 'fancy' })).toContain('Mẫu CV không hợp lệ');
    expect(await msg({ file: fakePdf() })).toContain('CV chỉ chấp nhận file PDF');
    expect((await ds.query(`SELECT count(*)::int n FROM cvs c JOIN users u ON u.id=c.candidate_id WHERE u.email=$1`, [c.user.email]))[0].n).toBe(0);
  });

  it('PUT: thay dữ liệu + file; người khác → 404; CV upload → 409 "Chỉ sửa được CV tạo online"', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    const cv = (await create(c)).body;
    const oldKey = (await ds.query(`SELECT file_key FROM cvs WHERE id=$1`, [cv.id]))[0].file_key;
    const updated = await put(c, cv.id, { template: 'classic', title: 'CV mới', data: cvBuilderData({ objective: 'Mục tiêu mới' }), file: pdfBuffer('CV online v2') });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({ template: 'classic', title: 'CV mới' });
    expect((await http().get(`/api/v1/cvs/${cv.id}`).set(bearer(c.accessToken))).body.builderData.objective).toBe('Mục tiêu mới');
    const newKey = (await ds.query(`SELECT file_key FROM cvs WHERE id=$1`, [cv.id]))[0].file_key;
    expect(newKey).not.toBe(oldKey);
    expect((await http().get(`/api/v1/cvs/${cv.id}/file`).set(bearer(c.accessToken)).buffer(true)).body.toString()).toContain('CV online v2');

    const other = await registerAndLogin(app, UserRole.CANDIDATE);
    expect((await put(other, cv.id)).status).toBe(404);
    const upload = await http().post('/api/v1/cvs').set(bearer(c.accessToken)).field('title', 'CV upload').attach('file', pdfBuffer(), 'cv.pdf');
    const r = await put(c, upload.body.id);
    expect(r.status).toBe(409);
    expect(r.body.message).toBe('Chỉ sửa được CV tạo online');
  });

  it('ứng tuyển bằng CV online → NTD tải đúng PDF; sửa CV sau khi nộp → NTD vẫn nhận bản cũ', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    const cv = (await create(c, { file: pdfBuffer('BAN NOP LUC DAU') })).body;
    const job = await publishedJob(app, emp, admin, jobBody(catId));
    const a = await http().post('/api/v1/applications').set(bearer(c.accessToken)).send({ jobId: job.id, cvId: cv.id });
    expect(a.status).toBe(201);
    await put(c, cv.id, { file: pdfBuffer('BAN SUA SAU') });
    const f = await http().get(`/api/v1/employer/applications/${a.body.id}/cv`).set(bearer(emp.accessToken)).buffer(true);
    expect(f.status).toBe(200);
    expect(f.headers['content-type']).toContain('application/pdf');
    expect(f.body.toString()).toContain('BAN NOP LUC DAU');
  });

  it('CV thứ 11 (kể cả online) → 400 như giới hạn 10 CV hiện có', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    for (let i = 0; i < 10; i++) expect((await create(c, { title: `CV số ${i}` })).status).toBe(201);
    const r = await create(c, { title: 'CV thứ 11' });
    expect(r.status).toBe(400);
    expect(r.body.message).toBe('Mỗi ứng viên tối đa 10 CV');
  });
});
