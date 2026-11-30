import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

/** Giới hạn request mỗi IP (common/throttle): đặt giới hạn nhỏ rồi vượt qua nó. */
describe('Giới hạn tần suất request (e2e)', () => {
  let app: INestApplication;
  const saved = { limit: process.env.THROTTLE_LIMIT, upload: process.env.THROTTLE_UPLOAD_LIMIT };

  beforeAll(async () => {
    // ConfigModule đọc biến môi trường lúc nạp module → đặt trước khi import app.
    process.env.THROTTLE_LIMIT = '5';
    const { createTestApp } = await import('./utils/test-app.js');
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
    process.env.THROTTLE_LIMIT = saved.limit;
    process.env.THROTTLE_UPLOAD_LIMIT = saved.upload;
  });

  it('vượt giới hạn → 429 với thông báo tiếng Việt; health không bị tính', async () => {
    const http = () => request(app.getHttpServer());
    for (let i = 0; i < 5; i++) {
      expect((await http().get('/api/v1/locations/provinces')).status).toBe(200);
    }
    const blocked = await http().get('/api/v1/locations/provinces');
    expect(blocked.status).toBe(429);
    expect(blocked.body).toMatchObject({ statusCode: 429, message: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút' });
    expect(blocked.headers['retry-after']).toBeDefined();

    for (let i = 0; i < 10; i++) {
      expect((await http().get('/api/v1/health')).status).toBe(200);
    }
  });

  it('đếm theo IP thật (X-Forwarded-For từ Nginx), IP khác không bị ảnh hưởng', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/locations/provinces').set('X-Forwarded-For', '203.0.113.9');
    expect(res.status).toBe(200);
  });
});
