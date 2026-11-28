import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

describe('Đánh giá công ty (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let admin: LoggedIn;
  let emp: LoggedIn;
  let companyId: number;
  let slug: string;
  const http = () => request(app.getHttpServer());
  const review = (over: Record<string, unknown> = {}) => ({
    rating: 4,
    title: 'Môi trường tốt',
    pros: 'Đồng nghiệp thân thiện, sếp hỗ trợ',
    cons: 'Lương tăng chậm, ít đào tạo',
    isAnonymous: false,
    ...over,
  });
  const post = (who: LoggedIn, over: Record<string, unknown> = {}, id = companyId) =>
    http().post(`/api/v1/companies/${id}/reviews`).set(bearer(who.accessToken)).send(review(over));
  const company = async (id = companyId) =>
    (await ds.query(`SELECT rating_avg::float AS avg, rating_count AS count FROM companies WHERE id=$1`, [id]))[0] as { avg: number; count: number };
  /** Điểm "đúng" tính lại từ đầu bằng SQL — để so với số đã lưu. */
  const truth = async (id = companyId) =>
    (await ds.query(
      `SELECT coalesce(round(avg(rating)::numeric, 1), 0)::float AS avg, count(*)::int AS count
       FROM company_reviews WHERE company_id=$1 AND NOT is_hidden AND deleted_at IS NULL`, [id],
    ))[0] as { avg: number; count: number };
  const candidate = () => registerAndLogin(app, UserRole.CANDIDATE);

  beforeEach(async () => {
    app ??= await createTestApp();
    ds = app.get(DataSource);
    await resetDb(ds);
    admin = await registerAndLogin(app, UserRole.ADMIN);
    ({ emp, companyId } = await verifiedEmployer(app, admin, 'Công ty Đánh Giá'));
    slug = (await ds.query(`SELECT slug FROM companies WHERE id=$1`, [companyId]))[0].slug;
  });
  afterAll(async () => {
    await app.close();
  });

  it('đánh giá → rating công ty cập nhật; sửa điểm → cập nhật lại; xóa → về 0', async () => {
    const c1 = await candidate();
    const c2 = await candidate();
    const r1 = await post(c1, { rating: 5 });
    expect(r1.status).toBe(201);
    await post(c2, { rating: 2 });
    expect(await company()).toEqual({ avg: 3.5, count: 2 });
    const patch = await http().patch(`/api/v1/reviews/${r1.body.id}`).set(bearer(c1.accessToken)).send({ rating: 3 });
    expect(patch.status).toBe(200);
    expect(await company()).toEqual({ avg: 2.5, count: 2 });
    expect((await http().patch(`/api/v1/reviews/${r1.body.id}`).set(bearer(c2.accessToken)).send({ rating: 1 })).status).toBe(404);
    expect((await http().delete(`/api/v1/reviews/${r1.body.id}`).set(bearer(c1.accessToken))).status).toBe(204);
    expect(await company()).toEqual({ avg: 2, count: 1 });
    // xóa xong thì viết lại được
    expect((await post(c1, { rating: 4 })).status).toBe(201);
  });

  it('công khai: tóm tắt + phân bố; ẩn danh → "Ẩn danh", JSON không lộ id/email người viết', async () => {
    const c1 = await candidate();
    const c2 = await candidate();
    await post(c1, { rating: 5, isAnonymous: true });
    await post(c2, { rating: 3 });
    const res = await http().get(`/api/v1/companies/${slug}/reviews?sort=highest`);
    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({ avg: 4, count: 2, distribution: { 1: 0, 2: 0, 3: 1, 4: 0, 5: 1 } });
    expect(res.body.items[0]).toMatchObject({ rating: 5, authorName: 'Ẩn danh' });
    expect(res.body.items[1].authorName).toMatch(/^Test CANDIDATE/);
    const json = JSON.stringify(res.body.items[0]);
    expect(json).not.toContain(c1.user.email);
    expect(res.body.items[0]).not.toHaveProperty('candidateId');
    expect(json).not.toContain(`"${c1.user.id}"`);
    const low = await http().get(`/api/v1/companies/${slug}/reviews?sort=lowest`);
    expect(low.body.items[0].rating).toBe(3);
    expect((await http().get(`/api/v1/companies/khong-ton-tai/reviews`)).status).toBe(404);
  });

  it('viết lần 2 → 409; công ty chưa VERIFIED → 409; chưa xác minh email → 403; NTD viết → 403; dữ liệu sai → 400', async () => {
    const c = await candidate();
    expect((await post(c)).status).toBe(201);
    const dup = await post(c);
    expect(dup.status).toBe(409);
    expect(dup.body.message).toBe('Bạn đã đánh giá công ty này, hãy sửa đánh giá cũ');

    const pendingEmp = await registerAndLogin(app, UserRole.EMPLOYER);
    const pc = await http().post('/api/v1/companies').set(bearer(pendingEmp.accessToken))
      .send({ taxCode: '0199999999', name: 'Công ty chưa duyệt', addresses: [{ provinceId: 1, addressDetail: 'Số 1 Phố Huế' }] });
    expect(pc.status, JSON.stringify(pc.body)).toBe(201);
    const notVerified = await post(c, {}, pc.body.id);
    expect(notVerified.status).toBe(409);
    expect(notVerified.body.message).toBe('Chỉ đánh giá được công ty đã xác minh');

    const unverified = await registerAndLogin(app, UserRole.CANDIDATE, { verified: false });
    expect((await post(unverified)).status).toBe(403);
    expect((await post(emp)).status).toBe(403);
    const c2 = await candidate();
    expect((await post(c2, { rating: 6 })).status).toBe(400);
    expect((await post(c2, { rating: 0 })).status).toBe(400);
    expect((await post(c2, { pros: 'ngắn' })).status).toBe(400);
    expect((await post(c2, {}, 999999)).status).toBe(404);
  });

  it('GET /reviews/mine?companyId → { review } của mình hoặc { review: null }', async () => {
    const c = await candidate();
    const mine = () => http().get(`/api/v1/reviews/mine?companyId=${companyId}`).set(bearer(c.accessToken));
    expect((await mine()).body).toEqual({ review: null });
    await post(c, { rating: 5, isAnonymous: true });
    expect((await mine()).body.review).toMatchObject({ rating: 5, isAnonymous: true, isHidden: false, companyId });
  });

  it('admin ẩn → không tính điểm, không hiện công khai; bỏ ẩn → tính lại; lý do ngắn → 400; ứng viên gọi → 403', async () => {
    const c1 = await candidate();
    const c2 = await candidate();
    const r = (await post(c1, { rating: 1 })).body;
    await post(c2, { rating: 5 });
    expect(await company()).toEqual({ avg: 3, count: 2 });
    const hide = (reason: string, who = admin) => http().post(`/api/v1/admin/reviews/${r.id}/hide`).set(bearer(who.accessToken)).send({ reason });
    expect((await hide('x')).status).toBe(400);
    expect((await hide('Ngôn từ xúc phạm', c1)).status).toBe(403);
    expect((await hide('Ngôn từ xúc phạm')).status).toBe(200);
    expect(await company()).toEqual({ avg: 5, count: 1 });
    const pub = await http().get(`/api/v1/companies/${slug}/reviews`);
    expect(pub.body.items).toHaveLength(1);
    expect(pub.body.summary.count).toBe(1);
    // tác giả vẫn thấy bài của mình kèm lý do
    const mine = await http().get(`/api/v1/reviews/mine?companyId=${companyId}`).set(bearer(c1.accessToken));
    expect(mine.body.review).toMatchObject({ isHidden: true, hiddenReason: 'Ngôn từ xúc phạm' });

    const list = await http().get('/api/v1/admin/reviews?hidden=true').set(bearer(admin.accessToken));
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({ id: r.id, company: { name: 'Công ty Đánh Giá' }, author: { email: c1.user.email } });
    expect((await http().post(`/api/v1/admin/reviews/${r.id}/unhide`).set(bearer(admin.accessToken))).status).toBe(200);
    expect(await company()).toEqual({ avg: 3, count: 2 });
    expect((await http().get('/api/v1/admin/reviews?hidden=false&q=Đánh Giá').set(bearer(admin.accessToken))).body.items).toHaveLength(2);
  });

  it('10 ứng viên gửi ĐỒNG THỜI + admin ẩn giữa chừng → rating_count/rating_avg khớp tính lại bằng SQL', async () => {
    const cs = await Promise.all(Array.from({ length: 10 }, () => candidate()));
    const first = (await post(cs[0], { rating: 1 })).body;
    const results = await Promise.all([
      ...cs.slice(1).map((c, i) => post(c, { rating: (i % 5) + 1 })),
      http().post(`/api/v1/admin/reviews/${first.id}/hide`).set(bearer(admin.accessToken)).send({ reason: 'Spam quảng cáo' }),
    ]);
    expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([200, ...Array(9).fill(201)]);
    expect(await company()).toEqual(await truth());
    expect((await company()).count).toBe(9);
  });

  it('cùng 1 ứng viên gửi 2 lần đồng thời → 1 thành công, 1 bị 409 (không 500)', async () => {
    const c = await candidate();
    const [a, b] = await Promise.all([post(c), post(c)]);
    expect([a.status, b.status].sort((x, y) => x - y)).toEqual([201, 409]);
    expect(await company()).toEqual({ avg: 4, count: 1 });
  });
});
