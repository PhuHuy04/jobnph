import { SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { LocationSelect } from '@/components/shared/location-select';
import { CategorySelect } from '@/components/shared/category-select';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/input';
import type { JobFilters } from '@/lib/job-filters';
import { labels, options } from '@/lib/labels';
import { cn } from '@/lib/cn';

const SALARY_OPTIONS = [5, 10, 15, 20, 30, 50].map((m) => ({ value: m * 1_000_000, label: `Từ ${m} triệu` }));
const EXPERIENCE_OPTIONS = [
  { value: 0, label: 'Không yêu cầu' },
  { value: 1, label: 'Tối đa 1 năm' },
  { value: 2, label: 'Tối đa 2 năm' },
  { value: 3, label: 'Tối đa 3 năm' },
  { value: 5, label: 'Tối đa 5 năm' },
];

type Props = { filters: JobFilters; onChange: (patch: Partial<JobFilters>) => void; onReset: () => void };

/** Bộ lọc bên trái (trên mobile: bấm nút "Bộ lọc" để mở). Mỗi thay đổi đẩy ngay vào URL. */
export function JobFiltersPanel({ filters, onChange, onReset }: Props) {
  const [open, setOpen] = useState(false);
  const num = (v: string) => (v === '' ? undefined : Number(v));
  return (
    <>
      <Button variant="outline" className="w-full lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open}>
        <SlidersHorizontal className="size-4" /> Bộ lọc
      </Button>
      <div className={cn('space-y-4 rounded-xl border border-slate-200 bg-white p-4', open ? 'mt-3 block' : 'hidden lg:block')}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Lọc nâng cao</h2>
          <button type="button" onClick={onReset} className="flex items-center gap-1 text-sm text-slate-500 hover:text-red-600">
            <X className="size-3.5" /> Xóa lọc
          </button>
        </div>
        <Field label="Địa điểm">
          <div>
            <LocationSelect withWard={false} provinceId={filters.provinceId} idPrefix="filter" onChange={(v) => onChange({ provinceId: v.provinceId })} />
          </div>
        </Field>
        <Field label="Ngành nghề">
          <CategorySelect value={filters.categoryId ?? ''} onChange={(e) => onChange({ categoryId: num(e.target.value) })} />
        </Field>
        <Field label="Mức lương">
          <Select value={filters.salaryMin ?? ''} onChange={(e) => onChange({ salaryMin: num(e.target.value) })}>
            <option value="">Tất cả mức lương</option>
            {SALARY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Kinh nghiệm">
          <Select value={filters.experienceMax ?? ''} onChange={(e) => onChange({ experienceMax: num(e.target.value) })}>
            <option value="">Tất cả</option>
            {EXPERIENCE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Cấp bậc">
          <Select value={filters.level ?? ''} onChange={(e) => onChange({ level: (e.target.value || undefined) as JobFilters['level'] })}>
            <option value="">Tất cả cấp bậc</option>
            {options(labels.jobLevel).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Hình thức làm việc">
          <Select value={filters.workType ?? ''} onChange={(e) => onChange({ workType: (e.target.value || undefined) as JobFilters['workType'] })}>
            <option value="">Tất cả hình thức</option>
            {options(labels.workType).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </>
  );
}
