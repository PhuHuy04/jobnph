import { describe, expect, it } from 'vitest';
import { envValidationSchema } from './env.validation.js';

// Giá trị giả, chỉ để kiểm tra schema.
const prod = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgres://u:p@db:5432/x',
  APP_URL: 'https://jobnph.click',
  JWT_ACCESS_SECRET: 'a'.repeat(40),
  JWT_REFRESH_SECRET: 'b'.repeat(40),
  ADMIN_PASSWORD: 'R@nd0m-Str0ng-Pass',
  SMTP_HOST: 'smtp.gmail.com',
};
const check = (env: Record<string, string>) => envValidationSchema.validate(env, { abortEarly: false });

describe('envValidationSchema', () => {
  it('cấu hình production hợp lệ → không lỗi', () => {
    expect(check(prod).error).toBeUndefined();
  });

  it.each([
    ['APP_URL', 'http://jobnph.click'],
    ['JWT_ACCESS_SECRET', 'ngan-qua-16-ky-tu-x'],
    ['JWT_REFRESH_SECRET', 'ngan-qua-16-ky-tu-y'],
    ['ADMIN_PASSWORD', 'Admin@123'],
    ['ADMIN_PASSWORD', 'Ngan@12345'],
    ['SMTP_HOST', 'localhost'],
  ])('production với %s=%s → lỗi', (key, value) => {
    expect(check({ ...prod, [key]: value }).error).toBeDefined();
  });

  it('production thiếu ADMIN_PASSWORD (dùng mặc định) → lỗi', () => {
    const { ADMIN_PASSWORD: _omit, ...rest } = prod;
    expect(check(rest).error).toBeDefined();
  });

  it('production thiếu SMTP_HOST (mặc định localhost) → lỗi', () => {
    const { SMTP_HOST: _omit, ...rest } = prod;
    expect(check(rest).error).toBeDefined();
  });

  it('2 JWT secret giống nhau ở production → lỗi', () => {
    expect(check({ ...prod, JWT_REFRESH_SECRET: prod.JWT_ACCESS_SECRET }).error).toBeDefined();
  });

  it('lỗi production có thông báo tiếng Việt', () => {
    const msg = check({ ...prod, APP_URL: 'http://jobnph.click' }).error?.message ?? '';
    expect(msg).toMatch(/https/);
    expect(msg).toMatch(/phải/);
  });

  it('development vẫn chấp nhận giá trị mặc định (không phá máy dev)', () => {
    const res = check({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgres://u:p@localhost:5432/x',
      JWT_ACCESS_SECRET: 'dev-access-secret-123',
      JWT_REFRESH_SECRET: 'dev-access-secret-123',
    });
    expect(res.error).toBeUndefined();
    expect(res.value.ADMIN_PASSWORD).toBe('Admin@123');
  });
});
