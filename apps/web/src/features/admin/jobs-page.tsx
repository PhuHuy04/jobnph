import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { getAdminJobs } from '@/api/endpoints/admin';
import { qk } from '@/api/query-keys';
import { JobStatus } from '@/api/schemas/enums';
import { JobStatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { PageTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { FilterTabs } from '@/components/ui/tabs';
import { formatDate, formatSalary } from '@/lib/format';
import { labels } from '@/lib/labels';

const TABS = (['PENDING', 'PUBLISHED', 'REJECTED', 'CLOSED', 'EXPIRED'] as const).map((s) => ({ value: s, label: labels.jobStatus[s] }));

export function AdminJobsPage() {
  const [params, setParams] = useState<{ status: JobStatus; q?: string; page: number; limit: number }>({ status: 'PENDING', page: 1, limit: 20 });
  const [q, setQ] = useState('');
  const query = useQuery({ queryKey: qk.admin.jobs(params), queryFn: () => getAdminJobs(params), placeholderData: keepPreviousData });
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setParams((p) => ({ ...p, q: q.trim() || undefined, page: 1 }));
  };
  return (
    <div>
      <PageTitle title="Duyệt tin tuyển dụng" description="Tin chỉ hiện công khai sau khi được duyệt." />
      <FilterTabs tabs={TABS} value={params.status} onChange={(status) => setParams((p) => ({ ...p, status, page: 1 }))} className="mb-4" />
      <form role="search" onSubmit={onSearch} className="mb-4 flex gap-2">
        <Input type="search" aria-label="Từ khóa" placeholder="Tiêu đề tin…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button type="submit"><Search className="size-4" /> Tìm</Button>
      </form>
      {query.isPending ? (
        <LoadingState rows={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title={params.status === 'PENDING' ? 'Không có tin nào chờ duyệt' : 'Không có tin'} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="table-stack w-full min-w-[720px] text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Tin</th>
                  <th className="px-4 py-3">Công ty</th>
                  <th className="px-4 py-3">Lương</th>
                  <th className="px-4 py-3">Hạn nộp</th>
                  <th className="px-4 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.data.items.map((j) => (
                  <tr key={j.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><Link to={`/admin/tin-tuyen-dung/${j.id}`} className="font-medium text-slate-900 hover:text-brand-700">{j.title}</Link></td>
                    <td data-label="Công ty" className="px-4 py-3 text-slate-600">{j.company.name}</td>
                    <td data-label="Lương" className="px-4 py-3">{formatSalary(j)}</td>
                    <td data-label="Hạn nộp" className="px-4 py-3">{j.dueDate ? formatDate(j.dueDate) : '—'}</td>
                    <td data-label="Trạng thái" className="px-4 py-3"><JobStatusBadge status={j.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination className="mt-6" page={params.page} totalPages={query.data.meta.totalPages} onChange={(page) => setParams((p) => ({ ...p, page }))} />
        </>
      )}
    </div>
  );
}
