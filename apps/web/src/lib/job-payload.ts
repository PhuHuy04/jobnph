import type { JobBody } from '@/api/endpoints/types';
import { IMPORTANT_JOB_FIELDS } from './job-status';
import type { JobFormValues } from './validation';

/** Dạng "đã sửa" của react-hook-form: true, hoặc object/mảng lồng nhau chứa true. */
type Dirty = Partial<Record<keyof JobFormValues, unknown>>;
const isDirty = (d: unknown): boolean =>
  d === true || (Array.isArray(d) ? d.some(isDirty) : typeof d === 'object' && d !== null && Object.values(d).some(isDirty));

const SALARY = ['salaryMin', 'salaryMax', 'salaryNegotiable'] as const;
const TEXT_CLEARABLE = ['requirement', 'benefit', 'qualification', 'workingTime'] as const;

/** Tạo tin: gửi mọi trường có giá trị. */
export function toCreateBody(v: JobFormValues): JobBody {
  return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== '')) as JobBody;
}

/**
 * Sửa tin: CHỈ gửi trường người dùng đã đổi.
 * Lý do: backend so từng trường quan trọng để quyết định đưa tin đang đăng về "chờ duyệt".
 * Nếu gửi lại mô tả (HTML đã được TipTap chuẩn hóa, khác chuỗi gốc dù người dùng không sửa) → tin bị về chờ duyệt oan.
 */
export function toPatchBody(v: JobFormValues, dirty: Dirty): Partial<JobBody> {
  const keys = new Set((Object.keys(dirty) as (keyof JobFormValues)[]).filter((k) => isDirty(dirty[k])));
  if (SALARY.some((k) => keys.has(k))) SALARY.forEach((k) => keys.add(k)); // lương: gửi cả bộ cho nhất quán
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    const val = v[k];
    if (val === undefined && (TEXT_CLEARABLE as readonly string[]).includes(k)) out[k] = ''; // xóa trắng
    else if (val !== undefined) out[k] = val;
  }
  return out as Partial<JobBody>;
}

/** Các trường quan trọng đã đổi → sửa tin đang đăng sẽ khiến tin quay về chờ duyệt. */
export function changedImportantFields(dirty: Dirty): string[] {
  return IMPORTANT_JOB_FIELDS.filter((k) => isDirty(dirty[k]));
}
