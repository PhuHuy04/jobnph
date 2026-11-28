import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { UserRole } from '../../src/common/enums.js';
import { addDays, vnToday } from '../../src/common/utils/vn-date.js';
import { bearer, registerAndLogin, type LoggedIn } from './auth.js';

let taxSeq = 1000000;

/** NTD có công ty đã được admin xác minh. */
export async function verifiedEmployer(
  app: INestApplication,
  admin: LoggedIn,
  name = `Công ty Test ${taxSeq}`,
  provinceId = 1,
): Promise<{ emp: LoggedIn; companyId: number }> {
  const http = request(app.getHttpServer());
  const emp = await registerAndLogin(app, UserRole.EMPLOYER);
  taxSeq += 1;
  const c = await http
    .post('/api/v1/companies')
    .set(bearer(emp.accessToken))
    .send({ taxCode: `01${String(taxSeq).padStart(8, '0')}`, name, addresses: [{ provinceId, addressDetail: 'Địa chỉ test' }] });
  if (c.status !== 201) throw new Error(`company ${c.status} ${JSON.stringify(c.body)}`);
  const v = await request(app.getHttpServer()).post(`/api/v1/admin/companies/${c.body.id}/verify`).set(bearer(admin.accessToken));
  if (v.status !== 200) throw new Error(`verify ${v.status}`);
  return { emp, companyId: c.body.id };
}

export async function createCategory(app: INestApplication, admin: LoggedIn, name: string, parentId?: number) {
  const res = await request(app.getHttpServer())
    .post('/api/v1/admin/categories')
    .set(bearer(admin.accessToken))
    .send({ name, parentId });
  return res.body as { id: number; slug: string };
}

export function jobBody(categoryId: number, over: Record<string, unknown> = {}) {
  return {
    categoryId,
    title: 'Lập trình viên Backend NodeJS',
    description: '<p>Phát triển API cho hệ thống tuyển dụng</p>',
    requirement: '<ul><li>1 năm kinh nghiệm NodeJS</li></ul>',
    benefit: '<p>Lương tháng 13</p>',
    level: 'JUNIOR',
    experienceMin: 1,
    quantity: 2,
    salaryMin: 15000000,
    salaryMax: 25000000,
    salaryNegotiable: false,
    workType: 'FULL_TIME',
    qualification: 'Đại học',
    workingTime: 'Thứ 2 - Thứ 6, 8:30 - 17:30',
    dueDate: addDays(vnToday(), 30),
    locations: [{ provinceId: 1, address: 'Cầu Giấy, Hà Nội' }],
    ...over,
  };
}

/** Tạo tin, gửi duyệt và admin duyệt → PUBLISHED. Trả về job đã đăng. */
export async function publishedJob(
  app: INestApplication,
  emp: LoggedIn,
  admin: LoggedIn,
  body: Record<string, unknown>,
) {
  const http = () => request(app.getHttpServer());
  const created = await http().post('/api/v1/employer/jobs').set(bearer(emp.accessToken)).send(body);
  if (created.status !== 201) throw new Error(`job ${created.status} ${JSON.stringify(created.body)}`);
  const sub = await http().post(`/api/v1/employer/jobs/${created.body.id}/submit`).set(bearer(emp.accessToken));
  if (sub.status !== 200) throw new Error(`submit ${sub.status} ${JSON.stringify(sub.body)}`);
  const ok = await http().post(`/api/v1/admin/jobs/${created.body.id}/approve`).set(bearer(admin.accessToken));
  if (ok.status !== 200) throw new Error(`approve ${ok.status} ${JSON.stringify(ok.body)}`);
  return ok.body as { id: number; slug: string; status: string };
}
