import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Columns3, Rows3 } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { getApplicants, getEmployerJob } from '@/api/endpoints/employer';
import { qk } from '@/api/query-keys';
import { ApplicationStatus } from '@/api/schemas/enums';
import { PersonAvatar } from '@/components/shared/person-avatar';
import { ApplicationStatusBadge } from '@/components/shared/status-badge';
import { PageTitle } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { FilterTabs } from '@/components/ui/tabs';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/cn';
import { labels } from '@/lib/labels';
import { ApplicantsBoard } from './applicants-board';

/** Ứng viên theo 1 tin: tab trạng thái có số đếm (meta.statusCounts do backend tính bằng GROUP BY). */
export function ApplicantsPage() {
  const jobId = Number(useParams().id);
  const [sp, setSp] = useSearchParams();
  const status = ApplicationStatus.safeParse(sp.get('status')).data;
  const board = sp.get('view') === 'board';
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const params = { status, page, limit: 20 };
  const job = useQuery({ queryKey: qk.employer.job(jobId), queryFn: () => getEmployerJob(jobId) });
  const query = useQuery({ queryKey: qk.employer.applicants(jobId, params), queryFn: () => getApplicants(jobId, params), placeholderData: keepPreviousData, enabled: !board });

  const counts = query.data?.meta.statusCounts ?? {};
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const tabs = [
    { value: '', label: 'Tất cả', count: total },
    ...ApplicationStatus.options.map((s) => ({ value: s, label: labels.applicationStatus[s], count: counts[s] ?? 0 })),
  ];
  const go = (next: { status?: string; page?: number }) => {
    const out = new URLSearchParams();
    if (next.status) out.set('status', next.status);
    if (next.page && next.page > 1) out.set('page', String(next.page));
    setSp(out);
  };

  return (
    <div>
      <Link to={`/nha-tuyen-dung/tin-tuyen-dung/${jobId}`} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-brand-700">
        <ArrowLeft className="size-4" /> Về tin tuyển dụng
      </Link>
      <PageTitle
        title="Ứng viên"
        description={job.data?.title}
        actions={
          <div role="group" aria-label="Kiểu hiển thị" className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
            {([['table', 'Bảng', Rows3], ['board', 'Cột', Columns3]] as const).map(([v, label, Icon]) => (
              <button
                key={v}
                type="button"
                aria-pressed={(v === 'board') === board}
                onClick={() => setSp(v === 'board' ? new URLSearchParams({ view: 'board' }) : new URLSearchParams())}
                className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium', (v === 'board') === board ? 'bg-brand-700 text-white' : 'text-slate-600 hover:bg-slate-100')}
              >
                <Icon className="size-4" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
        }
      />
      {board ? (
        <ApplicantsBoard jobId={jobId} />
      ) : (
      <>
      <FilterTabs tabs={tabs} value={status ?? ''} onChange={(v) => go({ status: v })} className="mb-4" />
      {query.isPending ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title={status ? 'Không có hồ sơ ở trạng thái này' : 'Chưa có ứng viên nào ứng tuyển'} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="table-stack w-full min-w-[720px] text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Ứng viên</th>
                  <th className="px-4 py-3">Kinh nghiệm</th>
                  <th className="px-4 py-3">CV</th>
                  <th className="px-4 py-3">Ngày nộp</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.data.items.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <PersonAvatar name={a.fullName} url={a.avatarUrl} className="size-9" />
                        <div className="min-w-0">
                          <Link to={`/nha-tuyen-dung/ho-so/${a.id}`} className="font-medium text-slate-900 hover:text-brand-700">{a.fullName}</Link>
                          <p className="text-xs text-slate-500">{a.headline ?? a.email}</p>
                        </div>
                      </div>
                    </td>
                    <td data-label="Kinh nghiệm" className="px-4 py-3">{a.yearsExp != null ? `${a.yearsExp} năm` : '—'}</td>
                    <td data-label="CV" className="px-4 py-3">{a.cvTitle}</td>
                    <td data-label="Ngày nộp" className="px-4 py-3">{formatDate(a.createdAt)}</td>
                    <td data-label="Trạng thái" className="px-4 py-3"><ApplicationStatusBadge status={a.status} /></td>
                    <td data-label="Ghi chú" className="max-w-48 truncate px-4 py-3 text-slate-500">{a.employerNote ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination className="mt-6" page={page} totalPages={query.data.meta.totalPages} onChange={(p) => go({ status, page: p })} />
        </>
      )}
      </>
      )}
    </div>
  );
}
