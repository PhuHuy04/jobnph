import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/common/enums.js';
import { bearer, registerAndLogin, type LoggedIn } from './utils/auth.js';
import { resetDb } from './utils/db.js';
import { createCategory, jobBody, publishedJob, verifiedEmployer } from './utils/scenario.js';
import { createTestApp } from './utils/test-app.js';

describe('Tìm kiếm việc làm (e2e)', () => {
  let app: INestApplication;
  let admin: LoggedIn;
  const ids: Record<string, number> = {};
  let itCat: number;
  let accCat: number;
  let backendCat: number;
  const http = () => request(app.getHttpServer());
  const search = async (qs: string) => {
    const res = await http().get(`/api/v1/jobs?${qs}`);
    expect(res.status).toBe(200);
    return res.body as { items: { id: number; title: string; provinces: string[] }[]; meta: { total: number; totalPages: number } };
  };
  const titles = async (qs: string) => (await search(qs)).items.map((j) => j.title).sort();

  beforeAll(async () => {
    app = await createTestApp();
    await resetDb(app.get(DataSource));
    admin = await registerAndLogin(app, UserRole.ADMIN);
    const { emp } = await verifiedEmployer(app, admin, 'Công ty Tìm Kiếm');
    itCat = (await createCategory(app, admin, 'Công nghệ thông tin')).id;
    backendCat = (await createCategory(app, admin, 'Backend', itCat)).id;
    accCat = (await createCategory(app, admin, 'Kế toán')).id;
    const salesCat = (await createCategory(app, admin, 'Kinh doanh')).id;

    ids.ketoan = (
      await publishedJob(app, emp, admin, jobBody(accCat, {
        title: 'Kế toán tổng hợp',
        description: '<p>Lập báo cáo tài chính</p>',
        salaryMin: 10000000,
        salaryMax: 15000000,
        experienceMin: 2,
        level: 'MIDDLE',
        locations: [{ provinceId: 1, address: 'Hà Nội' }],
      }))
    ).id;
    ids.backend = (
      await publishedJob(app, emp, admin, jobBody(backendCat, {
        title: 'Backend Developer NodeJS',
        salaryMin: 20000000,
        salaryMax: 35000000,
        experienceMin: 3,
        workType: 'REMOTE',
        locations: [{ provinceId: 79, address: 'TP.HCM' }],
      }))
    ).id;
    ids.sales = (
      await publishedJob(app, emp, admin, jobBody(salesCat, {
        title: 'Nhân viên Kinh doanh',
        salaryMin: undefined,
        salaryMax: undefined,
        salaryNegotiable: true,
        experienceMin: 0,
        level: 'FRESHER',
        locations: [{ provinceId: 48, address: 'Đà Nẵng' }],
      }))
    ).id;

    // Công ty chưa xác minh có tin PUBLISHED (giả lập: công ty bị đưa về PENDING sau khi đăng)
    const { emp: emp2, companyId } = await verifiedEmployer(app, admin, 'Công ty Bị Hủy Xác Minh');
    await publishedJob(app, emp2, admin, jobBody(accCat, { title: 'Kế toán viên ẩn' }));
    await app.get(DataSource).query(`UPDATE companies SET verify_status='PENDING' WHERE id=$1`, [companyId]);
  });
  afterAll(async () => {
    await app.close();
  });

  it('[Review Focus 2] "  KE   toan " (không dấu, hoa thường, thừa cách) → chỉ tin kế toán', async () => {
    expect(await titles(`q=${encodeURIComponent('  KE   toan ')}`)).toEqual(['Kế toán tổng hợp']);
  });

  it('"kế toán" có dấu → như trên', async () => {
    expect(await titles(`q=${encodeURIComponent('kế toán')}`)).toEqual(['Kế toán tổng hợp']);
  });

  it('tìm trong mô tả: "bao cao tai chinh" → tin kế toán', async () => {
    expect(await titles(`q=${encodeURIComponent('bao cao tai chinh')}`)).toEqual(['Kế toán tổng hợp']);
  });

  it('một phần từ: "node" → tin backend', async () => {
    expect(await titles('q=node')).toEqual(['Backend Developer NodeJS']);
  });

  it('q rỗng → không lọc (3 tin, không có tin của công ty chưa xác minh)', async () => {
    const r = await search('q=');
    expect(r.meta.total).toBe(3);
    expect(r.items.map((j) => j.title)).not.toContain('Kế toán viên ẩn');
  });

  it('mỗi tin có lượt xem (viewCount) để giao diện gắn nhãn HOT', async () => {
    const r = await search('');
    for (const j of r.items as unknown as { viewCount: unknown }[]) expect(Number.isInteger(j.viewCount)).toBe(true);
  });

  it('lọc tỉnh 79 → chỉ backend, có tên tỉnh', async () => {
    const r = await search('provinceId=79');
    expect(r.items.map((j) => j.id)).toEqual([ids.backend]);
    expect(r.items[0].provinces).toEqual(['Thành phố Hồ Chí Minh']);
  });

  it('salaryMin=18tr → chỉ backend (tin thỏa thuận bị loại)', async () => {
    expect((await search('salaryMin=18000000')).items.map((j) => j.id)).toEqual([ids.backend]);
  });

  it('sort=salary → backend đứng đầu', async () => {
    expect((await search('sort=salary')).items[0].id).toBe(ids.backend);
  });

  it('lọc ngành cha (CNTT) gồm cả tin ngành con (Backend)', async () => {
    expect((await search(`categoryId=${itCat}`)).items.map((j) => j.id)).toEqual([ids.backend]);
  });

  it('experienceMax=1 → chỉ tin kinh doanh; level/workType lọc đúng', async () => {
    expect((await search('experienceMax=1')).items.map((j) => j.id)).toEqual([ids.sales]);
    expect((await search('level=MIDDLE')).items.map((j) => j.id)).toEqual([ids.ketoan]);
    expect((await search('workType=REMOTE')).items.map((j) => j.id)).toEqual([ids.backend]);
  });

  it('phân trang limit=2 → totalPages=2', async () => {
    const r = await search('limit=2');
    expect(r.items).toHaveLength(2);
    expect(r.meta).toMatchObject({ total: 3, totalPages: 2 });
  });

  it('sort không hợp lệ → 400', async () => {
    expect((await http().get('/api/v1/jobs?sort=abc')).status).toBe(400);
  });

  it('employer xem tin của mình kèm bearer vẫn dùng được API công khai', async () => {
    const c = await registerAndLogin(app, UserRole.CANDIDATE);
    const res = await http().get('/api/v1/jobs').set(bearer(c.accessToken));
    expect(res.body.meta.total).toBe(3);
  });
});
