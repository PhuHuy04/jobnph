import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../../src/common/enums.js';
import { DEFAULT_PASSWORD } from './factories.js';

export type LoggedIn = {
  user: { id: number; email: string };
  accessToken: string;
  refreshCookie: string;
};

let seq = 0;

/** Lấy chuỗi cookie refresh_token từ header Set-Cookie. */
export function refreshCookieOf(res: request.Response): string {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const c = raw?.find((x) => x.startsWith('refresh_token='));
  if (!c) throw new Error('Không có cookie refresh_token');
  return c.split(';')[0];
}

/** Đăng ký qua API (ADMIN tạo thẳng DB), đánh dấu đã xác minh (mặc định) rồi đăng nhập. */
export async function registerAndLogin(
  app: INestApplication,
  role: UserRole,
  opts: { verified?: boolean; email?: string } = {},
): Promise<LoggedIn> {
  seq += 1;
  const email = opts.email ?? `${role.toLowerCase()}${seq}_${Date.now()}@test.vn`;
  const ds = app.get(DataSource);
  const http = request(app.getHttpServer());
  if (role === UserRole.ADMIN) {
    const { createUser } = await import('./factories.js');
    await createUser(ds, { role, email });
  } else {
    const reg = await http
      .post('/api/v1/auth/register')
      .send({ email, password: DEFAULT_PASSWORD, role, fullName: `Test ${role} ${seq}` });
    if (reg.status !== 201) throw new Error(`register ${reg.status} ${JSON.stringify(reg.body)}`);
    if (opts.verified !== false) {
      await ds.query(`UPDATE users SET email_verified_at = now() WHERE email = $1`, [email]);
    }
  }
  const res = await http.post('/api/v1/auth/login').send({ email, password: DEFAULT_PASSWORD });
  if (res.status !== 200) throw new Error(`login ${res.status} ${JSON.stringify(res.body)}`);
  return {
    user: { id: res.body.user.id, email },
    accessToken: res.body.accessToken,
    refreshCookie: refreshCookieOf(res),
  };
}

export const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
