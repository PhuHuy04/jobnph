import { z } from 'zod';

/**
 * Schema cho FORM. Luật trùng với DTO của backend để người dùng biết lỗi ngay khi gõ,
 * nhưng backend VẪN kiểm tra lại (không bao giờ tin dữ liệu từ trình duyệt).
 */

// ── Xác thực (apps/api/src/modules/auth/dto/auth.dto.ts) ─────────────────────
export const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
const PASSWORD_MSG = 'Mật khẩu phải từ 8 ký tự, gồm cả chữ và số';

export const emailField = z.string().trim().toLowerCase().pipe(z.email({ error: 'Email không hợp lệ' }));
const passwordField = z.string().regex(PASSWORD_RULE, PASSWORD_MSG);
export const fullNameField = z.string().trim().min(2, 'Họ tên từ 2 đến 100 ký tự').max(100, 'Họ tên từ 2 đến 100 ký tự');

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});
export type LoginForm = z.input<typeof loginSchema>;

export const registerSchema = z
  .object({
    fullName: fullNameField,
    email: emailField,
    password: passwordField,
    confirmPassword: z.string(),
    role: z.enum(['CANDIDATE', 'EMPLOYER']),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Mật khẩu nhập lại không khớp' });
export type RegisterForm = z.input<typeof registerSchema>;

export const forgotSchema = z.object({ email: emailField });
export type ForgotForm = z.input<typeof forgotSchema>;

export const resetSchema = z
  .object({ newPassword: passwordField, confirmPassword: z.string() })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'Mật khẩu nhập lại không khớp' });
export type ResetForm = z.input<typeof resetSchema>;
