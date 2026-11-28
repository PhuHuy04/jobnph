import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema, resetSchema } from './validation';

const firstMsg = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues[0]?.message;

describe('Form xác thực — luật trùng backend (auth.dto.ts)', () => {
  const ok = { fullName: 'Nguyễn Văn A', email: ' A@Test.VN ', password: 'abc12345', confirmPassword: 'abc12345', role: 'CANDIDATE' as const };

  it('đăng ký hợp lệ → email được trim + chữ thường', () => {
    const r = registerSchema.safeParse(ok);
    expect(r.success).toBe(true);
    expect(r.data?.email).toBe('a@test.vn');
  });
  it.each([
    ['abcdefgh', 'thiếu số'],
    ['12345678', 'thiếu chữ'],
    ['ab1', 'quá ngắn'],
    ['a1'.repeat(37), 'quá 72 ký tự'],
  ])('mật khẩu "%s" (%s) → lỗi', (password) => {
    const r = registerSchema.safeParse({ ...ok, password, confirmPassword: password });
    expect(firstMsg(r)).toBe('Mật khẩu phải từ 8 ký tự, gồm cả chữ và số');
  });
  it('nhập lại không khớp → lỗi ở confirmPassword', () => {
    const r = registerSchema.safeParse({ ...ok, confirmPassword: 'khac1234' });
    expect(r.error?.issues[0].path).toEqual(['confirmPassword']);
    expect(firstMsg(r)).toBe('Mật khẩu nhập lại không khớp');
  });
  it('họ tên 1 ký tự → lỗi', () => {
    expect(firstMsg(registerSchema.safeParse({ ...ok, fullName: ' A ' }))).toBe('Họ tên từ 2 đến 100 ký tự');
  });
  it('vai trò ADMIN không được tự đăng ký', () => {
    expect(registerSchema.safeParse({ ...ok, role: 'ADMIN' }).success).toBe(false);
  });
  it('đăng nhập: email sai định dạng / mật khẩu trống', () => {
    expect(firstMsg(loginSchema.safeParse({ email: '', password: 'x' }))).toBe('Email không hợp lệ');
    expect(firstMsg(loginSchema.safeParse({ email: 'a@b.vn', password: '' }))).toBe('Vui lòng nhập mật khẩu');
  });
  it('đặt lại mật khẩu cũng theo luật mật khẩu', () => {
    expect(resetSchema.safeParse({ newPassword: 'abc12345', confirmPassword: 'abc12345' }).success).toBe(true);
    expect(resetSchema.safeParse({ newPassword: 'abcdefgh', confirmPassword: 'abcdefgh' }).success).toBe(false);
  });
});
