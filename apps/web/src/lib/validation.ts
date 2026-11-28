import { z } from 'zod';
import { CompanySize, JobLevel, WorkType } from '@/api/schemas/enums';
import { addDays, vnLocalToIso } from './vn-date';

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

// ── Tin tuyển dụng (apps/api/src/modules/jobs/dto/job.dto.ts + jobs.service.validate) ─

export const MAX_DUE_DAYS = 90;
/** Ô trống → undefined. */
const blank = (v: unknown) => (v === '' || v === null || (typeof v === 'number' && Number.isNaN(v)) ? undefined : v);
const optText = (max: number) => z.preprocess(blank, z.string().trim().max(max, `Tối đa ${max} ký tự`).optional());
const plain = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').trim();
const intIn = (min: number, max: number, msg: string) => z.coerce.number<string | number>().int(msg).min(min, msg).max(max, msg);
const optMoney = z.preprocess(blank, z.coerce.number().int('Lương phải là số nguyên').min(0, 'Lương không được âm').optional());

export const jobLocationSchema = z.object({
  provinceId: z.number({ error: 'Vui lòng chọn tỉnh/thành nơi làm việc' }).int(),
  wardId: z.number().int().optional(),
  address: z.string().trim().min(2, 'Địa chỉ làm việc từ 2 đến 255 ký tự').max(255, 'Địa chỉ làm việc từ 2 đến 255 ký tự'),
});

/**
 * `today` truyền vào (ngày giờ VN) để test được và để luật hạn nộp giống hệt server.
 * `originalDueDate`: chỉ truyền cho tin ĐANG ĐĂNG — không đổi hạn nộp thì không kiểm tra lại (đúng như backend).
 * Tin nháp/bị từ chối: backend luôn kiểm tra lại hạn → đừng truyền.
 */
export function jobFormSchema(today: string, opts: { originalDueDate?: string | null } = {}) {
  return z
    .object({
      categoryId: z.coerce.number<string | number>({ error: 'Vui lòng chọn ngành nghề' }).int().positive('Vui lòng chọn ngành nghề'),
      title: z.string().trim().min(10, 'Tiêu đề từ 10 đến 150 ký tự').max(150, 'Tiêu đề từ 10 đến 150 ký tự'),
      description: z
        .string()
        .max(20000, 'Mô tả quá dài')
        .refine((h) => h.length >= 20 && plain(h).length > 0, 'Mô tả công việc từ 20 ký tự'),
      requirement: z.preprocess(blank, z.string().max(20000).optional()),
      benefit: z.preprocess(blank, z.string().max(20000).optional()),
      level: JobLevel,
      experienceMin: intIn(0, 20, 'Kinh nghiệm từ 0 đến 20 năm'),
      quantity: intIn(1, 999, 'Số lượng tuyển từ 1 đến 999'),
      salaryMin: optMoney,
      salaryMax: optMoney,
      salaryNegotiable: z.boolean(),
      workType: WorkType,
      qualification: optText(100),
      workingTime: optText(200),
      dueDate: z.string({ error: 'Vui lòng chọn hạn nộp hồ sơ' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn hạn nộp hồ sơ'),
      locations: z.array(jobLocationSchema).min(1, 'Cần ít nhất 1 nơi làm việc').max(5, 'Tối đa 5 nơi làm việc'),
      skillIds: z.array(z.number().int()).max(10, 'Tối đa 10 kỹ năng'),
    })
    .superRefine((v, ctx) => {
      if (!v.salaryNegotiable) {
        if (v.salaryMin === undefined && v.salaryMax === undefined) {
          ctx.addIssue({ code: 'custom', path: ['salaryMin'], message: 'Vui lòng nhập mức lương hoặc chọn Thỏa thuận' });
        } else if (v.salaryMin !== undefined && v.salaryMax !== undefined && v.salaryMin > v.salaryMax) {
          ctx.addIssue({ code: 'custom', path: ['salaryMax'], message: 'Lương tối thiểu phải nhỏ hơn hoặc bằng lương tối đa' });
        }
      }
      if (v.dueDate !== opts.originalDueDate) {
        if (v.dueDate <= today) ctx.addIssue({ code: 'custom', path: ['dueDate'], message: 'Hạn nộp phải từ ngày mai' });
        else if (v.dueDate > addDays(today, MAX_DUE_DAYS)) {
          ctx.addIssue({ code: 'custom', path: ['dueDate'], message: `Hạn nộp tối đa ${MAX_DUE_DAYS} ngày kể từ hôm nay` });
        }
      }
    })
    .transform((v) => (v.salaryNegotiable ? { ...v, salaryMin: undefined, salaryMax: undefined } : v));
}
export type JobFormInput = z.input<ReturnType<typeof jobFormSchema>>;
export type JobFormValues = z.output<ReturnType<typeof jobFormSchema>>;

// ── Công ty (apps/api/src/modules/companies/dto/company.dto.ts) ─────────────
export const companyFormSchema = z.object({
  taxCode: z.string().trim().regex(/^\d{10}(\d{3})?$/, 'Mã số thuế gồm 10 hoặc 13 chữ số'),
  name: z.string().trim().min(2, 'Tên công ty từ 2 đến 200 ký tự').max(200, 'Tên công ty từ 2 đến 200 ký tự'),
  size: z.preprocess(blank, CompanySize.optional()),
  website: z.preprocess(blank, z.string().trim().regex(/^https?:\/\/[^\s.]+\.[^\s]+$/i, 'Website phải bắt đầu bằng http:// hoặc https://').max(255).optional()),
  email: z.preprocess(blank, z.string().trim().pipe(z.email({ error: 'Email không hợp lệ' })).optional()),
  phone: z.preprocess(blank, z.string().trim().regex(/^0\d{9,10}$/, 'Số điện thoại không hợp lệ').optional()),
  description: z.preprocess(blank, z.string().max(20000).optional()),
});
export type CompanyFormInput = z.input<typeof companyFormSchema>;
export type CompanyFormValues = z.output<typeof companyFormSchema>;

export const addressSchema = z.object({
  provinceId: z.number({ error: 'Vui lòng chọn tỉnh/thành' }).int(),
  wardId: z.number().int().optional(),
  addressDetail: z.string().trim().min(2, 'Địa chỉ từ 2 đến 255 ký tự').max(255, 'Địa chỉ từ 2 đến 255 ký tự'),
});
export const addressesSchema = z.array(addressSchema).min(1, 'Cần ít nhất 1 địa chỉ').max(10, 'Tối đa 10 địa chỉ');

// ── Lý do (admin) ─────────────────────────────────────────────────────────
export const rejectReasonSchema = z.string().trim().min(10).max(500);
export const lockReasonSchema = z.string().trim().min(5).max(500);

// ── Hẹn phỏng vấn (apps/api/src/modules/interviews/interview-rules.ts) ─────────
const MIN_LEAD_MS = 30 * 60_000;
const MAX_AHEAD_MS = 60 * 24 * 60 * 60_000;
const isHttpUrl = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * `now` truyền vào để test được; ô giờ là datetime-local hiểu theo giờ VN, đầu ra là ISO UTC.
 * `keepAt` (ISO của lịch đang sửa): giữ nguyên giờ thì bỏ qua luật "≥ 30 phút" — sát giờ vẫn sửa được link.
 */
export function interviewSchema(now: Date, opts: { keepAt?: string } = {}) {
  return z
    .object({
      scheduledAt: z
        .string()
        .min(1, 'Vui lòng chọn giờ phỏng vấn')
        .transform((v, ctx) => {
          const iso = vnLocalToIso(v);
          if (!iso) {
            ctx.addIssue({ code: 'custom', message: 'Vui lòng chọn giờ phỏng vấn' });
            return z.NEVER;
          }
          if (opts.keepAt && new Date(opts.keepAt).getTime() === new Date(iso).getTime()) return iso;
          const diff = new Date(iso).getTime() - now.getTime();
          if (diff < MIN_LEAD_MS) ctx.addIssue({ code: 'custom', message: 'Giờ phỏng vấn phải sau thời điểm hiện tại ít nhất 30 phút' });
          else if (diff > MAX_AHEAD_MS) ctx.addIssue({ code: 'custom', message: 'Chỉ hẹn phỏng vấn trong vòng 60 ngày tới' });
          return iso;
        }),
      durationMinutes: intIn(15, 480, 'Thời lượng từ 15 đến 480 phút'),
      mode: z.enum(['ONLINE', 'ONSITE']),
      locationOrLink: z.string().trim(),
      note: optText(1000),
    })
    .superRefine((v, ctx) => {
      if (v.mode === 'ONLINE' && !(isHttpUrl(v.locationOrLink) && v.locationOrLink.length <= 500)) {
        ctx.addIssue({ code: 'custom', path: ['locationOrLink'], message: 'Link phỏng vấn phải bắt đầu bằng http:// hoặc https://' });
      }
      if (v.mode === 'ONSITE' && (v.locationOrLink.length < 5 || v.locationOrLink.length > 255)) {
        ctx.addIssue({ code: 'custom', path: ['locationOrLink'], message: 'Địa điểm phỏng vấn phải từ 5 đến 255 ký tự' });
      }
    });
}
export type InterviewFormInput = z.input<ReturnType<typeof interviewSchema>>;
export type InterviewFormValues = z.output<ReturnType<typeof interviewSchema>>;

// ── Đánh giá công ty (apps/api/src/modules/reviews/dto/review.dto.ts) ─────────
export const reviewSchema = z.object({
  rating: z.number({ error: 'Vui lòng chọn số sao' }).int().min(1, 'Vui lòng chọn số sao').max(5, 'Vui lòng chọn số sao'),
  title: z.string().trim().min(5, 'Tiêu đề từ 5 đến 120 ký tự').max(120, 'Tiêu đề từ 5 đến 120 ký tự'),
  pros: z.string().trim().min(10, 'Ưu điểm từ 10 đến 2000 ký tự').max(2000, 'Ưu điểm từ 10 đến 2000 ký tự'),
  cons: z.string().trim().min(10, 'Nhược điểm từ 10 đến 2000 ký tự').max(2000, 'Nhược điểm từ 10 đến 2000 ký tự'),
  isAnonymous: z.boolean(),
});
export type ReviewFormInput = z.input<typeof reviewSchema>;
export type ReviewFormValues = z.output<typeof reviewSchema>;
