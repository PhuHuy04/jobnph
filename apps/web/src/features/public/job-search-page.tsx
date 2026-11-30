import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { searchJobs } from '@/api/endpoints/jobs';
import { qk } from '@/api/query-keys';
import { JobCard } from '@/components/shared/job-card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { parseJobFilters, toApiParams, toSearchParams, type JobFilters } from '@/lib/job-filters';
import { JobFiltersPanel } from './job-filters-panel';
import { formatNumber } from '@/lib/format';

export function JobSearchPage() {
  const [sp, setSp] = useSearchParams();
  const filters = parseJobFilters(sp);
  const [keyword, setKeyword] = useState(filters.q ?? '');

  const query = useQuery({
    queryKey: qk.jobs.search(toApiParams(filters)),
    queryFn: () => searchJobs(toApiParams(filters)),
    placeholderData: keepPreviousData, // đổi trang/bộ lọc vẫn giữ danh sách cũ trong lúc tải → không nhấp nháy
  });

  /** Đổi bộ lọc (khác trang) → luôn quay về trang 1. */
  const update = (patch: Partial<JobFilters>) => {
    const next = { ...filters, ...patch, page: patch.page ?? 1 };
    setSp(toSearchParams(next));
    if (patch.page) window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    update({ q: keyword.trim() || undefined });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <form role="search" onSubmit={onSearch} className="mb-6 flex gap-2 rounded-xl bg-brand-900 p-3">
        <Input
          type="search"
          aria-label="Từ khóa"
          placeholder="Vị trí, kỹ năng… (gõ không dấu cũng được)"
          value={keyword}
          maxLength={100}
          onChange={(e) => setKeyword(e.target.value)}
          className="h-11 border-0"
        />
        <Button type="submit" variant="accent" size="lg" className="h-11 shrink-0">
          <Search className="size-4" /> Tìm kiếm
        </Button>
      </form>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside>
          <JobFiltersPanel filters={filters} onChange={update} onReset={() => { setKeyword(''); setSp(new URLSearchParams()); }} />
        </aside>
        <section aria-label="Kết quả tìm kiếm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600">
              {query.data ? (
                <>
                  Tìm thấy <strong className="text-slate-900">{formatNumber(query.data.meta.total)}</strong> việc làm
                  {filters.q && <> cho “{filters.q}”</>}
                </>
              ) : (
                ' '
              )}
            </p>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Sắp xếp
              <Select className="h-9 w-auto" value={filters.sort} onChange={(e) => update({ sort: e.target.value as JobFilters['sort'] })}>
                <option value="newest">Mới nhất</option>
                <option value="salary">Lương cao nhất</option>
              </Select>
            </label>
          </div>

          {query.isPending ? (
            <LoadingState rows={5} />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          ) : query.data.items.length === 0 ? (
            <EmptyState title="Không tìm thấy việc làm phù hợp" description="Thử bỏ bớt bộ lọc hoặc dùng từ khóa ngắn hơn." />
          ) : (
            <div className={query.isPlaceholderData ? 'space-y-3 opacity-60' : 'space-y-3'}>
              {query.data.items.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
              <Pagination className="pt-4" page={filters.page} totalPages={query.data.meta.totalPages} onChange={(page) => update({ page })} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
