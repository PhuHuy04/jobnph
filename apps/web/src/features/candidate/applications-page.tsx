import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { getMyApplications } from '@/api/endpoints/applications';
import { qk } from '@/api/query-keys';
import { ApplicationStatus } from '@/api/schemas/enums';
import { CompanyLogo } from '@/components/shared/company-logo';
import { ApplicationStatusBadge } from '@/components/shared/status-badge';
import { buttonVariants } from '@/components/ui/button-variants';
import { PageTitle } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { FilterTabs } from '@/components/ui/tabs';
import { formatDate } from '@/lib/format';
import { labels } from '@/lib/labels';

const TABS = [{ value: '', label: 'Tất cả' }, ...ApplicationStatus.options.map((s) => ({ value: s, label: labels.applicationStatus[s] }))];

export function ApplicationsPage() {
  const [sp, setSp] = useSearchParams();
  const status = ApplicationStatus.safeParse(sp.get('status')).data;
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const params = { status, page, limit: 10 };
  const query = useQuery({ queryKey: qk.me.applications(params), queryFn: () => getMyApplications(params), placeholderData: keepPreviousData });
  const go = (next: { status?: string; page?: number }) => {
    const out = new URLSearchParams();
    if (next.status) out.set('status', next.status);
    if (next.page && next.page > 1) out.set('page', String(next.page));
    setSp(out);
  };

  return (
    <div>
      <PageTitle title="Việc đã ứng tuyển" description="Theo dõi trạng thái các hồ sơ bạn đã nộp." />
      <FilterTabs tabs={TABS} value={status ?? ''} onChange={(v) => go({ status: v })} className="mb-4" />
      {query.isPending ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState
          title={status ? 'Không có hồ sơ ở trạng thái này' : 'Bạn chưa ứng tuyển việc nào'}
          action={!status && <Link to="/viec-lam" className={buttonVariants()}>Tìm việc ngay</Link>}
        />
      ) : (
        <>
          <ul className="space-y-3">
            {query.data.items.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/ung-vien/viec-da-ung-tuyen/${a.id}`}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 rounded-xl border border-slate-200 bg-white p-3 hover:border-brand-200 hover:shadow-sm sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4 sm:p-4"
                >
                  <CompanyLogo name={a.company.name} url={a.company.logoUrl} className="size-12 self-start sm:self-center" />
                  <div className="min-w-0">
                    <p className="line-clamp-2 font-semibold text-slate-900 sm:truncate">{a.job.title}</p>
                    <p className="truncate text-sm text-slate-600">{a.company.name}</p>
                    <p className="text-xs text-slate-500">Nộp ngày {formatDate(a.createdAt)} · {a.cvTitle}</p>
                  </div>
                  <div className="col-start-2 sm:col-start-auto">
                    <ApplicationStatusBadge status={a.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination className="mt-6" page={page} totalPages={query.data.meta.totalPages} onChange={(p) => go({ status, page: p })} />
        </>
      )}
    </div>
  );
}
