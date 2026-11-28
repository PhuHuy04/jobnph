import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './utils/test-app.js';

describe('Địa giới hành chính (e2e)', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('có đúng 34 tỉnh/thành, sắp theo tên', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/locations/provinces');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(34);
    const names = res.body.map((p: { name: string }) => p.name);
    expect([...names].sort((a, b) => a.localeCompare(b, 'vi'))).toEqual(names);
    expect(res.headers['cache-control']).toBe('public, max-age=86400');
  });

  it('Hà Nội (id=1) có Phường Cầu Giấy', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/locations/provinces/1/wards');
    expect(res.status).toBe(200);
    expect(res.body.map((w: { name: string }) => w.name)).toContain('Phường Cầu Giấy');
    expect(res.headers['cache-control']).toBe('public, max-age=86400');
  });

  it('tỉnh không tồn tại → 404 tiếng Việt', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/locations/provinces/9999/wards');
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Không tìm thấy tỉnh/thành');
  });
});
