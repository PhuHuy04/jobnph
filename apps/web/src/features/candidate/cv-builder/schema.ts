import { z } from 'zod';

/**
 * Nội dung CV tạo online — TRÙNG luật CvBuilderDataDto (apps/api/src/modules/cvs/dto/cv-builder.dto.ts).
 * Form làm việc với chuỗi (ô trống = ''), schema chuẩn hóa: ô tuỳ chọn trống → bỏ hẳn, "đến nay" → null.
 */
export const CV_TEMPLATES = ['classic', 'modern', 'minimal'] as const;
export type CvTemplate = (typeof CV_TEMPLATES)[number];

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const MONTH_MSG = 'Tháng phải có dạng YYYY-MM';
const DATE_ORDER_MSG = 'Thời gian bắt đầu phải trước thời gian kết thúc';
const blank = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

const req = (min: number, max: number, msg: string) => z.string().trim().min(min, msg).max(max, msg);
const opt = (max: number, msg: string) => z.preprocess(blank, z.string().trim().max(max, msg).optional());
const httpUrl = (msg: string) =>
  z.preprocess(
    blank,
    z
      .string()
      .trim()
      .refine((v) => {
        try {
          const u = new URL(v);
          return u.protocol === 'http:' || u.protocol === 'https:';
        } catch {
          return false;
        }
      }, msg)
      .optional(),
  );
const month = z.string().regex(MONTH, MONTH_MSG);
const optMonth = z.preprocess(blank, month.optional());
/** Ô "đến tháng" trống = vẫn đang làm/học → null. */
const endMonth = z.preprocess((v) => (v == null || (typeof v === 'string' && v.trim() === '') ? null : v), month.nullable());
const checkOrder = (v: { startDate?: string; endDate?: string | null }, ctx: z.RefinementCtx) => {
  if (v.startDate && v.endDate && v.startDate > v.endDate) ctx.addIssue({ code: 'custom', path: ['endDate'], message: DATE_ORDER_MSG });
};

const experience = z
  .object({
    company: req(1, 150, 'Tên công ty từ 1 đến 150 ký tự'),
    position: req(1, 150, 'Vị trí từ 1 đến 150 ký tự'),
    startDate: month,
    endDate: endMonth,
    description: z.string().trim().max(3000, 'Mô tả tối đa 3000 ký tự'),
  })
  .superRefine(checkOrder);
const education = z
  .object({
    school: req(1, 150, 'Tên trường từ 1 đến 150 ký tự'),
    major: req(1, 150, 'Chuyên ngành từ 1 đến 150 ký tự'),
    startDate: month,
    endDate: endMonth,
    description: opt(1000, 'Mô tả tối đa 1000 ký tự'),
  })
  .superRefine(checkOrder);
const skill = z.object({
  name: req(1, 50, 'Tên kỹ năng từ 1 đến 50 ký tự'),
  level: z.coerce.number<string | number>().int('Mức kỹ năng từ 1 đến 5').min(1, 'Mức kỹ năng từ 1 đến 5').max(5, 'Mức kỹ năng từ 1 đến 5'),
});
const project = z
  .object({
    name: req(1, 150, 'Tên dự án từ 1 đến 150 ký tự'),
    role: opt(100, 'Vai trò tối đa 100 ký tự'),
    startDate: optMonth,
    endDate: z.preprocess(blank, month.nullable().optional()),
    description: z.string().trim().max(3000, 'Mô tả tối đa 3000 ký tự'),
    link: httpUrl('Link dự án phải bắt đầu bằng http:// hoặc https://'),
  })
  .superRefine(checkOrder);

/** Bỏ các khóa undefined (JSON gửi lên gọn, so sánh dữ liệu dễ). */
export function compact<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export const cvBuilderSchema = z
  .object({
  personal: z.object({
    fullName: req(2, 100, 'Họ tên từ 2 đến 100 ký tự'),
    title: opt(100, 'Chức danh tối đa 100 ký tự'),
    email: z.string().trim().pipe(z.email({ error: 'Email không hợp lệ' })),
    phone: z.preprocess(blank, z.string().trim().regex(/^0\d{9}$/, 'Số điện thoại gồm 10 số, bắt đầu bằng 0').optional()),
    address: opt(255, 'Địa chỉ tối đa 255 ký tự'),
    dob: z.preprocess(blank, z.iso.date({ error: 'Ngày sinh không hợp lệ' }).optional()),
    website: httpUrl('Website phải bắt đầu bằng http:// hoặc https://'),
  }),
  objective: opt(2000, 'Mục tiêu nghề nghiệp tối đa 2000 ký tự'),
  experiences: z.array(experience).max(15, 'Tối đa 15 kinh nghiệm'),
  educations: z.array(education).max(10, 'Tối đa 10 mục học vấn'),
  skills: z.array(skill).max(30, 'Tối đa 30 kỹ năng'),
  projects: z.array(project).max(15, 'Tối đa 15 dự án'),
  })
  .transform((v) => compact(v));

export type CvBuilderData = z.output<typeof cvBuilderSchema>;
export type CvBuilderForm = z.input<typeof cvBuilderSchema>;


const s = (v: string | null | undefined) => v ?? '';

/** Dữ liệu đã lưu → giá trị ban đầu cho form (null/undefined → ''). */
export function toFormValues(d: CvBuilderData): CvBuilderForm {
  return {
    personal: { fullName: d.personal.fullName, title: s(d.personal.title), email: d.personal.email, phone: s(d.personal.phone), address: s(d.personal.address), dob: s(d.personal.dob), website: s(d.personal.website) },
    objective: s(d.objective),
    experiences: d.experiences.map((e) => ({ ...e, endDate: s(e.endDate) })),
    educations: d.educations.map((e) => ({ ...e, endDate: s(e.endDate), description: s(e.description) })),
    skills: d.skills.map((k) => ({ ...k })),
    projects: d.projects.map((p) => ({ name: p.name, role: s(p.role), startDate: s(p.startDate), endDate: s(p.endDate), description: p.description, link: s(p.link) })),
  };
}
