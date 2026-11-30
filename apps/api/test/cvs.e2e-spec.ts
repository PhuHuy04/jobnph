import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { fakePdf, MB, pdfBuffer } from './utils/fixtures.js';
import { createTestApp } from './utils/test-app.js';

describe('CV upload (e2e)', () => {
  let app: INestApplication;
  let cand: LoggedIn;
  const http = () => request(app.getHttpServer());
  const upload = (who: LoggedIn, title: string, buf = pdfBuffer(title), name = 'cv.pdf') =>
    http().post('/api/v1/cvs').set(bearer(who.accessToken)).field('title', title).attach('file', buf, name);

  beforeAll(async () => {
    app = await createTestApp();
    await resetDb(app.get(DataSource));
    cand = await registerAndLogin(app, UserRole.CANDIDATE);
  });
  afterAll(async () => {
    await app.close();
  });

  it('upload PDF → 201, CV đầu tiên là mặc định', async () => {
    const res = await upload(cand, 'CV Backend');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: 'CV Backend', type: 'UPLOAD', isDefault: true, fileName: 'cv.pdf' });
  });

  it('file giả PDF → 400', async () => {
    const res = await upload(cand, 'Giả', fakePdf(), 'gia.pdf');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('CV chỉ chấp nhận file PDF');
  });

  it('file 5,5 MB → 400 với giới hạn của CV', async () => {
    const big = Buffer.concat([pdfBuffer(), Buffer.alloc(5.5 * MB)]);
    const res = await upload(cand, 'To', big);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('CV tối đa 5 MB');
  });

  it('file > 6 MB (vượt giới hạn cứng, bằng Nginx) → 413 tiếng Việt', async () => {
    const huge = Buffer.concat([pdfBuffer(), Buffer.alloc(6 * MB)]);
    const res = await upload(cand, 'To', huge);
    expect(res.status).toBe(413);
    expect(res.body.message).toContain('CV tối đa 5 MB');
  });

  it('thiếu tiêu đề → 400', async () => {
    const res = await http().post('/api/v1/cvs').set(bearer(cand.accessToken)).attach('file', pdfBuffer(), 'cv.pdf');
    expect(res.status).toBe(400);
  });

  it('đặt CV B làm mặc định → A hết mặc định; xóa B → A thành mặc định', async () => {
    const list0 = await http().get('/api/v1/cvs').set(bearer(cand.accessToken));
    const a = list0.body[0];
    const b = (await upload(cand, 'CV B')).body;
    expect(b.isDefault).toBe(false);
    const setDef = await http().post(`/api/v1/cvs/${b.id}/default`).set(bearer(cand.accessToken));
    expect(setDef.status).toBe(200);
    let list = (await http().get('/api/v1/cvs').set(bearer(cand.accessToken))).body;
    expect(list.find((c: { id: number }) => c.id === a.id).isDefault).toBe(false);
    expect(list.find((c: { id: number }) => c.id === b.id).isDefault).toBe(true);

    const del = await http().delete(`/api/v1/cvs/${b.id}`).set(bearer(cand.accessToken));
    expect(del.status).toBe(204);
    list = (await http().get('/api/v1/cvs').set(bearer(cand.accessToken))).body;
    expect(list.map((c: { id: number }) => c.id)).not.toContain(b.id);
    expect(list.find((c: { id: number }) => c.id === a.id).isDefault).toBe(true);
  });

  it('đổi tên CV', async () => {
    const list = (await http().get('/api/v1/cvs').set(bearer(cand.accessToken))).body;
    const res = await http().patch(`/api/v1/cvs/${list[0].id}`).set(bearer(cand.accessToken)).send({ title: 'CV mới' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('CV mới');
  });

  it('tối đa 10 CV — CV thứ 11 → 400', async () => {
    const other = await registerAndLogin(app, UserRole.CANDIDATE);
    for (let i = 1; i <= 10; i++) expect((await upload(other, `CV ${i}`)).status).toBe(201);
    const res = await upload(other, 'CV 11');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Mỗi ứng viên tối đa 10 CV');
  });

  it('chủ CV tải file → 200 application/pdf; người khác → 404', async () => {
    const list = (await http().get('/api/v1/cvs').set(bearer(cand.accessToken))).body;
    const own = await http().get(`/api/v1/cvs/${list[0].id}/file`).set(bearer(cand.accessToken));
    expect(own.status).toBe(200);
    expect(own.headers['content-type']).toContain('application/pdf');
    expect(own.headers['content-disposition']).toContain('inline');
    const other = await registerAndLogin(app, UserRole.CANDIDATE);
    const res = await http().get(`/api/v1/cvs/${list[0].id}/file`).set(bearer(other.accessToken));
    expect(res.status).toBe(404);
    const del = await http().delete(`/api/v1/cvs/${list[0].id}`).set(bearer(other.accessToken));
    expect(del.status).toBe(404);
  });

  it('nhà tuyển dụng không dùng API CV ứng viên → 403', async () => {
    const emp = await registerAndLogin(app, UserRole.EMPLOYER);
    expect((await http().get('/api/v1/cvs').set(bearer(emp.accessToken))).status).toBe(403);
  });
});
