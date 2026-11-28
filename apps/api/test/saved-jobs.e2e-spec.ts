import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { createCategory, jobBody, publishedJob, verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

describe('Lưu việc làm (e2e)', () => {
  let app: INestApplication;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let cand: LoggedIn;
  let catId: number;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    await resetDb(app.get(DataSource));
    admin = await registerAndLogin(app, UserRole.ADMIN);
    ({ emp } = await verifiedEmployer(app, admin));
    cand = await registerAndLogin(app, UserRole.CANDIDATE);
    catId = (await createCategory(app, admin, 'Kinh doanh')).id;
  });
  afterAll(async () => {
    await app.close();
  });

  it('lưu 2 lần vẫn chỉ 1 dòng; ids trả đúng', async () => {
    const job = await publishedJob(app, emp, admin, jobBody(catId));
    expect((await http().put(`/api/v1/saved-jobs/${job.id}`).set(bearer(cand.accessToken))).status).toBe(204);
    expect((await http().put(`/api/v1/saved-jobs/${job.id}`).set(bearer(cand.accessToken))).status).toBe(204);
    const ids = await http().get('/api/v1/saved-jobs/ids').set(bearer(cand.accessToken));
    expect(ids.body).toEqual([job.id]);
    const list = await http().get('/api/v1/saved-jobs').set(bearer(cand.accessToken));
    expect(list.body.meta.total).toBe(1);
    expect(list.body.items[0]).toMatchObject({ id: job.id, isOpen: true });
    expect(list.body.items[0].company.name).toBeTruthy();
  });

  it('bỏ lưu tin chưa lưu → 204', async () => {
    expect((await http().delete('/api/v1/saved-jobs/999999').set(bearer(cand.accessToken))).status).toBe(204);
  });

  it('lưu tin DRAFT → 404', async () => {
    const draft = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send(jobBody(catId));
    expect((await http().put(`/api/v1/saved-jobs/${draft.body.id}`).set(bearer(cand.accessToken))).status).toBe(404);
  });

  it('tin đã lưu bị đóng → isOpen=false nhưng vẫn trong danh sách', async () => {
    const job = await publishedJob(app, emp, admin, jobBody(catId));
    await http().put(`/api/v1/saved-jobs/${job.id}`).set(bearer(cand.accessToken));
    await http().post(`/api/v1/employer/jobs/${job.id}/close`).set(bearer(emp.accessToken));
    const list = await http().get('/api/v1/saved-jobs').set(bearer(cand.accessToken));
    expect(list.body.items.find((j: { id: number }) => j.id === job.id).isOpen).toBe(false);
  });

  it('bỏ lưu → biến khỏi danh sách', async () => {
    const ids = (await http().get('/api/v1/saved-jobs/ids').set(bearer(cand.accessToken))).body as number[];
    await http().delete(`/api/v1/saved-jobs/${ids[0]}`).set(bearer(cand.accessToken));
    const after = (await http().get('/api/v1/saved-jobs/ids').set(bearer(cand.accessToken))).body;
    expect(after).not.toContain(ids[0]);
  });

  it('NTD gọi → 403', async () => {
    expect((await http().get('/api/v1/saved-jobs').set(bearer(emp.accessToken))).status).toBe(403);
  });
});
