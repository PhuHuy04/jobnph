import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { createTestApp } from './utils/test-app.js';

describe('Ngành nghề & kỹ năng (e2e)', () => {
  let app: INestApplication;
  let admin: LoggedIn;
  let candidate: LoggedIn;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    await resetDb(app.get(DataSource));
    admin = await registerAndLogin(app, UserRole.ADMIN);
    candidate = await registerAndLogin(app, UserRole.CANDIDATE);
  });
  afterAll(async () => {
    await app.close();
  });

  it('admin tạo ngành cha + con → cây đúng', async () => {
    const parent = await http()
      .post('/api/v1/admin/categories')
      .set(bearer(admin.accessToken))
      .send({ name: 'Công nghệ thông tin' });
    expect(parent.status).toBe(201);
    expect(parent.body.slug).toBe('cong-nghe-thong-tin');
    const child = await http()
      .post('/api/v1/admin/categories')
      .set(bearer(admin.accessToken))
      .send({ name: 'Lập trình Backend', parentId: parent.body.id });
    expect(child.status).toBe(201);

    const tree = await http().get('/api/v1/categories');
    expect(tree.status).toBe(200);
    const it = tree.body.find((c: { id: number }) => c.id === parent.body.id);
    expect(it.children.map((c: { name: string }) => c.name)).toEqual(['Lập trình Backend']);
  });

  it('tạo ngành cấp 3 → 400', async () => {
    const tree = await http().get('/api/v1/categories');
    const childId = tree.body[0].children[0].id;
    const res = await http()
      .post('/api/v1/admin/categories')
      .set(bearer(admin.accessToken))
      .send({ name: 'Cấp ba', parentId: childId });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Chỉ hỗ trợ 2 cấp ngành nghề');
  });

  it('trùng tên → slug tự thêm hậu tố', async () => {
    const res = await http()
      .post('/api/v1/admin/categories')
      .set(bearer(admin.accessToken))
      .send({ name: 'Công nghệ thông tin' });
    expect(res.body.slug).toBe('cong-nghe-thong-tin-2');
  });

  it('sửa và xóa ngành chưa dùng', async () => {
    const c = await http()
      .post('/api/v1/admin/categories')
      .set(bearer(admin.accessToken))
      .send({ name: 'Tạm' });
    const upd = await http()
      .patch(`/api/v1/admin/categories/${c.body.id}`)
      .set(bearer(admin.accessToken))
      .send({ name: 'Tạm thời', sortOrder: 5 });
    expect(upd.status).toBe(200);
    expect(upd.body.name).toBe('Tạm thời');
    const del = await http().delete(`/api/v1/admin/categories/${c.body.id}`).set(bearer(admin.accessToken));
    expect(del.status).toBe(204);
    const tree = await http().get('/api/v1/categories');
    expect(tree.body.find((x: { id: number }) => x.id === c.body.id)).toBeUndefined();
  });

  it('xóa ngành cha còn ngành con → 409', async () => {
    const tree = await http().get('/api/v1/categories');
    const res = await http().delete(`/api/v1/admin/categories/${tree.body[0].id}`).set(bearer(admin.accessToken));
    expect(res.status).toBe(409);
  });

  it('ứng viên gọi API admin → 403', async () => {
    const res = await http()
      .post('/api/v1/admin/categories')
      .set(bearer(candidate.accessToken))
      .send({ name: 'Không được' });
    expect(res.status).toBe(403);
  });

  it('kỹ năng: tạo, tìm không dấu, trùng tên 409', async () => {
    for (const name of ['ReactJS', 'NodeJS', 'Kế toán thuế']) {
      const r = await http().post('/api/v1/admin/skills').set(bearer(admin.accessToken)).send({ name });
      expect(r.status).toBe(201);
    }
    const dup = await http().post('/api/v1/admin/skills').set(bearer(admin.accessToken)).send({ name: 'reactjs' });
    expect(dup.status).toBe(409);
    const found = await http().get('/api/v1/skills?q=react');
    expect(found.body.map((s: { name: string }) => s.name)).toEqual(['ReactJS']);
    const vi = await http().get('/api/v1/skills?q=ke toan');
    expect(vi.body.map((s: { name: string }) => s.name)).toEqual(['Kế toán thuế']);
    const all = await http().get('/api/v1/skills');
    expect(all.body).toHaveLength(3);
  });

  it('kỹ năng: sửa và xóa', async () => {
    const all = await http().get('/api/v1/skills?q=node');
    const id = all.body[0].id;
    const upd = await http().patch(`/api/v1/admin/skills/${id}`).set(bearer(admin.accessToken)).send({ name: 'Node.js' });
    expect(upd.status).toBe(200);
    expect(upd.body.slug).toBe('node-js');
    const del = await http().delete(`/api/v1/admin/skills/${id}`).set(bearer(admin.accessToken));
    expect(del.status).toBe(204);
  });
});
