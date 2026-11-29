import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { ApplicationStatus } from '../src/common/enums.js';
import { BIG_MARK, runBigSeed } from '../src/database/seeds/big.seed.js';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { cleanupDemo, DEMO_PASSWORD, runDemoSeed } from '../src/database/seeds/demo.seed.js';
import { CvBuilderDataDto } from '../src/modules/cvs/dto/cv-builder.dto.js';
import { canTransitionApplication } from '../src/modules/applications/application-status.machine.js';
import { bearer } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { createTestApp } from './utils/test-app.js';

describe('Seed dữ liệu demo (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  const http = () => request(app.getHttpServer());
  const login = (email: string) => http().post('/api/v1/auth/login').send({ email, password: DEMO_PASSWORD });

  beforeAll(async () => {
    app = await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    const started = Date.now();
    await runDemoSeed(ds, { uploadDir: process.env.UPLOAD_DIR! });
    expect(Date.now() - started).toBeLessThan(60_000);
  }, 120_000);
  afterAll(async () => {
    await app.close();
  });

  it('đăng nhập được 3 loại tài khoản demo', async () => {
    const a = await login('admin@jobnph.local');
    expect(a.status).toBe(200);
    expect(a.body.user.role).toBe('ADMIN');
    const e = await login('ntd1@jobnph.local');
    expect(e.body.user).toMatchObject({ role: 'EMPLOYER', emailVerified: true });
    const c = await login('uv1@jobnph.local');
    expect(c.body.user.role).toBe('CANDIDATE');
    const cvs = await http().get('/api/v1/cvs').set(bearer(c.body.accessToken));
    expect(cvs.body.length).toBeGreaterThan(0);
    const file = await http().get(`/api/v1/cvs/${cvs.body[0].id}/file`).set(bearer(c.body.accessToken));
    expect(file.status).toBe(200);
    const comp = await http().get('/api/v1/companies/mine').set(bearer(e.body.accessToken));
    expect(comp.body.verifyStatus).toBe('VERIFIED');
  });

  it('quy mô dữ liệu đúng kế hoạch', async () => {
    const [r] = await ds.query(`
      SELECT (SELECT count(*)::int FROM companies) AS companies,
             (SELECT count(*)::int FROM companies WHERE verify_status='VERIFIED') AS verified,
             (SELECT count(*)::int FROM jobs) AS jobs,
             (SELECT count(*)::int FROM users WHERE role='CANDIDATE') AS candidates,
             (SELECT count(*)::int FROM applications) AS applications,
             (SELECT count(*)::int FROM categories WHERE parent_id IS NULL) AS parents`);
    expect(r).toMatchObject({ companies: 200, verified: 190, jobs: 3000, candidates: 5000, parents: 20 });
    expect(r.applications).toBeGreaterThan(10_000);
    const list = await http().get('/api/v1/jobs');
    expect(list.body.meta.total).toBeGreaterThanOrEqual(2000);
  });

  it('mọi hồ sơ có lịch sử hợp lệ theo máy trạng thái và khớp trạng thái hiện tại', async () => {
    const rows: { application_id: number; status: ApplicationStatus; path: ApplicationStatus[] }[] = await ds.query(`
      SELECT h.application_id, a.status, array_agg(h.to_status ORDER BY h.id) AS path
      FROM application_status_history h JOIN applications a ON a.id = h.application_id
      GROUP BY h.application_id, a.status`);
    const [{ n }] = await ds.query(`SELECT count(*)::int AS n FROM applications`);
    expect(rows.length).toBe(n);
    for (const r of rows) {
      expect(r.path[0]).toBe('APPLIED');
      expect(r.path.at(-1)).toBe(r.status);
      for (let i = 1; i < r.path.length; i++) {
        const actor = r.path[i] === 'WITHDRAWN' ? 'CANDIDATE' : 'EMPLOYER';
        expect(canTransitionApplication(r.path[i - 1], r.path[i], actor)).toBe(true);
      }
    }
  });

  it('chạy seed lần 2 không nhân đôi dữ liệu', async () => {
    await runDemoSeed(ds, { uploadDir: process.env.UPLOAD_DIR! });
    const [r] = await ds.query(`SELECT (SELECT count(*)::int FROM companies) AS c, (SELECT count(*)::int FROM users) AS u`);
    expect(r.c).toBe(200);
    expect(r.u).toBe(1 + 200 + 5000);
  }, 120_000);

  it('Lớp 2: điểm mọi công ty khớp đánh giá chưa ẩn; có ẩn danh + bị ẩn; có theo dõi', async () => {
    const [bad] = await ds.query(`
      SELECT count(*)::int AS n FROM companies c
      LEFT JOIN LATERAL (SELECT count(*)::int AS cnt, coalesce(round(avg(rating)::numeric, 1), 0) AS av
                         FROM company_reviews r WHERE r.company_id = c.id AND NOT r.is_hidden AND r.deleted_at IS NULL) x ON true
      WHERE c.rating_count <> x.cnt OR c.rating_avg <> x.av`);
    expect(bad.n).toBe(0);
    const [r] = await ds.query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE is_anonymous)::int AS anon,
      count(*) FILTER (WHERE is_hidden)::int AS hidden FROM company_reviews`);
    expect(r.total).toBeGreaterThan(1000);
    expect(r.anon).toBeGreaterThan(0);
    expect(r.hidden).toBeGreaterThan(0);
    const [f] = await ds.query(`SELECT count(*)::int AS n FROM company_follows`);
    expect(f.n).toBeGreaterThan(2000);
    // hồ sơ trải ra ~90 ngày để dashboard có hình
    const [span] = await ds.query(`SELECT extract(day FROM now() - min(created_at))::int AS days FROM applications`);
    expect(span.days).toBeGreaterThan(60);
  });

  it('Lớp 2: ntd1 có lịch phỏng vấn sắp tới; mọi lịch thuộc hồ sơ đang/đã qua vòng phỏng vấn; uv1 có CV online hợp lệ', async () => {
    const ntd = (await login('ntd1@jobnph.local')).body.accessToken;
    const iv = await http().get('/api/v1/employer/interviews').set(bearer(ntd));
    expect(iv.status).toBe(200);
    expect(iv.body.items.length).toBeGreaterThan(0);
    const [wrong] = await ds.query(`SELECT count(*)::int AS n FROM interviews i JOIN applications a ON a.id = i.application_id
      WHERE a.status NOT IN ('INTERVIEW','OFFERED','HIRED','REJECTED','WITHDRAWN')`);
    expect(wrong.n).toBe(0);

    const uv = (await login('uv1@jobnph.local')).body.accessToken;
    const cvs = await http().get('/api/v1/cvs').set(bearer(uv));
    const builder = cvs.body.find((c: { type: string }) => c.type === 'BUILDER');
    expect(builder).toBeTruthy();
    const detail = await http().get(`/api/v1/cvs/${builder.id}`).set(bearer(uv));
    const dto = plainToInstance(CvBuilderDataDto, detail.body.builderData);
    expect(await validate(dto, { whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
    const file = await http().get(`/api/v1/cvs/${builder.id}/file`).set(bearer(uv)).buffer(true);
    expect(file.status).toBe(200);
  });

  it('seed lớn (thu nhỏ để test) chạy được và giữ dữ liệu hợp lệ', async () => {
    const before = (await ds.query(`SELECT count(*)::int AS n FROM users`))[0].n;
    await runBigSeed(ds, { companies: 30, candidates: 2000, batch: 500 });
    const [r] = await ds.query(`SELECT (SELECT count(*)::int FROM users) AS u, (SELECT count(*)::int FROM companies) AS c`);
    expect(r.u - before).toBe(2000);
    expect(r.c).toBe(230);
    const [{ bad }] = await ds.query(
      `SELECT count(*)::int AS bad FROM applications a WHERE NOT EXISTS (SELECT 1 FROM application_status_history h WHERE h.application_id = a.id)`,
    );
    expect(bad).toBe(0);
  }, 120_000);

  it('cleanupDemo xóa sạch dữ liệu Lớp 2 của demo (đặt cuối vì xóa seed)', async () => {
    await cleanupDemo(ds, BIG_MARK); // dữ liệu seed lớn dùng ngành nghề demo → dọn trước
    await cleanupDemo(ds);
    const [r] = await ds.query(`SELECT (SELECT count(*)::int FROM company_reviews) AS reviews,
      (SELECT count(*)::int FROM company_follows) AS follows, (SELECT count(*)::int FROM interviews) AS interviews,
      (SELECT count(*)::int FROM cvs WHERE type = 'BUILDER') AS builders`);
    expect(r).toEqual({ reviews: 0, follows: 0, interviews: 0, builders: 0 });
  }, 60_000);
});
