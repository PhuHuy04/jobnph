import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Filter } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { JobSearchParams } from '@/api/endpoints/types';
import { searchJobs } from '@/api/endpoints/jobs';
import { qk } from '@/api/query-keys';
import { JobTile } from '@/components/shared/job-tile';
import { Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useCategories, useProvinces } from '@/hooks/use-catalog';
import { useScrollHints } from '@/hooks/use-scroll-hints';
import { cn } from '@/lib/cn';
import { shortProvince } from '@/lib/format';
import { PageButton } from './category-menu';

export const FEATURED_PAGE_SIZE = 12;
/** Tỉnh có nhiều việc làm nhất — hiện thành nút lọc nhanh. */
const TOP_PROVINCES = [1, 79, 48, 31, 24, 92, 22, 75];

type Mode = 'location' | 'salary' | 'experience' | 'category';
type Chip = { key: string; label: string; params: Partial<JobSearchParams> };

const MODES: { value: Mode; label: string }[] = [
  { value: 'location', label: 'Địa điểm' },
  { value: 'salary', label: 'Mức lương' },
  { value: 'experience', label: 'Kinh nghiệm' },
  { value: 'category', label: 'Ngành nghề' },
];
const ALL: Chip = { key: 'all', label: 'Tất cả', params: {} };
const SALARY: Chip[] = [ALL, ...[10, 15, 20, 30].map((m) => ({ key: `s${m}`, label: `Từ ${m} triệu`, params: { salaryMin: m * 1_000_000 } }))];
const EXPERIENCE: Chip[] = [
  ALL,
  { key: 'e0', label: 'Chưa có kinh nghiệm', params: { experienceMax: 0 } },
  { key: 'e1', label: 'Dưới 1 năm', params: { experienceMax: 1 } },
  { key: 'e3', label: 'Đến 3 năm', params: { experienceMax: 3 } },
  { key: 'e5', label: 'Đến 5 năm', params: { experienceMax: 5 } },
];

/** "Việc làm nổi bật" ở trang chủ: lọc nhanh theo địa điểm / lương / kinh nghiệm / ngành, lưới 3 cột, phân trang. */
export function FeaturedJobs() {
  const provinces = useProvinces();
  const categories = useCategories();
  const [mode, setMode] = useState<Mode>('location');
  const [chipKey, setChipKey] = useState('all');
  const [page, setPage] = useState(1);
  const chipsRef = useScrollHints<HTMLDivElement>(`${mode}-${chipKey}`);

  const chips: Chip[] =
    mode === 'salary'
      ? SALARY
      : mode === 'experience'
        ? EXPERIENCE
        : mode === 'category'
          ? [ALL, ...(categories.data ?? []).map((c) => ({ key: `c${c.id}`, label: c.name, params: { categoryId: c.id } }))]
          : [
              ALL,
              ...TOP_PROVINCES.flatMap((id) => {
                const p = provinces.data?.find((x) => x.id === id);
                return p ? [{ key: `p${id}`, label: shortProvince(p.name), params: { provinceId: id } }] : [];
              }),
            ];
  const chip = chips.find((c) => c.key === chipKey) ?? ALL;
  const params: JobSearchParams = { page, limit: FEATURED_PAGE_SIZE, sort: 'newest', ...chip.params };
  const query = useQuery({ queryKey: qk.jobs.search(params), queryFn: () => searchJobs(params), placeholderData: keepPreviousData });
  const totalPages = query.data?.meta.totalPages ?? 1;
  const pick = (key: string) => (setChipKey(key), setPage(1));
  const seeAll = `/viec-lam?${new URLSearchParams(Object.entries(chip.params).map(([k, v]) => [k, String(v)])).toString()}`;

  return (
    <section aria-labelledby="featured-title" className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="featured-title" className="text-xl font-bold text-brand-800 sm:text-2xl">
          Việc làm nổi bật
        </h2>
        <div className="flex items-center gap-3">
          <Link to={seeAll} className="text-sm font-medium text-brand-700 underline-offset-2 hover:underline">
            Xem tất cả
          </Link>
          <div className="hidden gap-2 sm:flex">
            <PageButton label="Xem trang trước" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} icon={<ChevronLeft className="size-4" />} />
            <PageButton label="Xem trang sau" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} icon={<ChevronRight className="size-4" />} />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center">
        <label className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 bg-white pl-3 text-sm text-slate-600 md:w-60">
          <Filter className="size-4 text-slate-400" aria-hidden="true" />
          <span className="shrink-0">Lọc theo:</span>
          <Select
            aria-label="Lọc việc làm nổi bật theo"
            className="h-10 min-w-0 flex-1 border-0 pl-1 font-medium text-slate-900 focus:ring-0"
            value={mode}
            onChange={(e) => (setMode(e.target.value as Mode), pick('all'))}
          >
            {MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
        </label>
        <div ref={chipsRef} role="group" aria-label="Giá trị lọc" className="scroll-hints -mx-4 flex min-w-0 flex-1 gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-0">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={c.key === chip.key}
              onClick={() => pick(c.key)}
              className={cn(
                'shrink-0 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors',
                c.key === chip.key ? 'bg-brand-700 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        {query.isPending ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, k) => (
              <Skeleton key={k} className="h-[6.5rem] rounded-xl" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : query.data.items.length === 0 ? (
          <EmptyState title="Chưa có việc làm phù hợp" description="Thử chọn bộ lọc khác." />
        ) : (
          <ul className={cn('grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3', query.isPlaceholderData && 'opacity-60')} aria-label="Danh sách việc làm nổi bật">
            {query.data.items.map((j) => (
              <li key={j.id}>
                <JobTile job={j} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-4 text-sm text-slate-500" aria-label="Phân trang việc làm nổi bật">
          <PageButton label="Trang trước" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} icon={<ChevronLeft className="size-4" />} />
          <span className="tabular-nums">
            <strong className="text-brand-700">{page}</strong> / {totalPages.toLocaleString('vi-VN')} trang
          </span>
          <PageButton label="Trang sau" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} icon={<ChevronRight className="size-4" />} />
        </div>
      )}
    </section>
  );
}
