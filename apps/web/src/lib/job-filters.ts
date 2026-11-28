import type { JobSearchParams } from '@/api/endpoints/types';
import { JobLevel, WorkType } from '@/api/schemas/enums';

/** Bộ lọc tìm việc — luôn lưu trong URL để người dùng copy link, bấm Back, F5 vẫn giữ nguyên. */
export type JobFilters = {
  q?: string;
  provinceId?: number;
  categoryId?: number;
  salaryMin?: number;
  experienceMax?: number;
  level?: JobLevel;
  workType?: WorkType;
  sort: 'newest' | 'salary';
  page: number;
};

export const PAGE_SIZE = 20;
const Q_MAX = 100; // trùng MaxLength(100) của JobSearchDto

/** Số nguyên ≥ min, sai thì undefined (bỏ qua). */
const int = (raw: string | null, min: number): number | undefined => {
  if (raw === null || raw.trim() === '' || !/^\d+$/.test(raw.trim())) return undefined;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= min ? n : undefined;
};
const oneOf = <T extends string>(raw: string | null, values: readonly T[]): T | undefined =>
  values.includes(raw as T) ? (raw as T) : undefined;

/** Đọc URL → bộ lọc. Giá trị sai (người dùng sửa tay) bị bỏ qua thay vì làm vỡ trang hay gửi request lỗi. */
export function parseJobFilters(sp: URLSearchParams): JobFilters {
  const q = sp.get('q')?.trim().slice(0, Q_MAX);
  const f: JobFilters = {
    q: q || undefined,
    provinceId: int(sp.get('provinceId'), 1),
    categoryId: int(sp.get('categoryId'), 1),
    salaryMin: int(sp.get('salaryMin'), 0),
    experienceMax: int(sp.get('experienceMax'), 0),
    level: oneOf(sp.get('level'), JobLevel.options),
    workType: oneOf(sp.get('workType'), WorkType.options),
    sort: sp.get('sort') === 'salary' ? 'salary' : 'newest',
    page: int(sp.get('page'), 1) ?? 1,
  };
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)) as JobFilters;
}

const ORDER = ['q', 'provinceId', 'categoryId', 'salaryMin', 'experienceMax', 'level', 'workType'] as const;

/** Bộ lọc → URL (bỏ giá trị mặc định cho link gọn). */
export function toSearchParams(f: JobFilters): URLSearchParams {
  const sp = new URLSearchParams();
  for (const k of ORDER) {
    const v = f[k];
    if (v !== undefined && v !== '') sp.set(k, String(v));
  }
  if (f.sort !== 'newest') sp.set('sort', f.sort);
  if (f.page > 1) sp.set('page', String(f.page));
  return sp;
}

/** Bộ lọc → tham số gọi GET /jobs. */
export function toApiParams(f: JobFilters): JobSearchParams {
  return { ...f, limit: PAGE_SIZE };
}
