import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './utils/test-app.js';

describe('Health & cấu hình toàn cục (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health → 200 ok, db up', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up', version: process.env.APP_VERSION || 'dev' });
  });

  it('route không tồn tại → 404 đúng định dạng lỗi', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/khong-ton-tai');
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('statusCode', 404);
    expect(res.body).toHaveProperty('error');
    expect(res.body).toHaveProperty('message');
  });

  it('page=0 → 400, message nhắc tới page', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/echo-page?page=0');
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body.message) + JSON.stringify(res.body.details)).toContain('page');
  });

  it('limit=1000 → 400', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/echo-page?limit=1000');
    expect(res.status).toBe(400);
  });

  it('page=abc → 400', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/echo-page?page=abc');
    expect(res.status).toBe(400);
  });

  it('không truyền gì → mặc định page=1, limit=20', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/echo-page');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ page: 1, limit: 20 });
  });
});
