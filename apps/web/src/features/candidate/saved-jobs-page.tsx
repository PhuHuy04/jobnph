import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { HeartOff } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { getSavedJobs } from '@/api/endpoints/saved-jobs';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import { CompanyLogo } from '@/components/shared/company-logo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { PageTitle } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToggleSave } from '@/hooks/use-candidate-ids';
import { cn } from '@/lib/cn';
import { dueLabel, formatSalary } from '@/lib/format';

export function SavedJobsPage() {
  const [page, setPage] = useState(1);
  const params = { page, limit: 10 };
  const query = useQuery({ queryKey: qk.me.saved(params), queryFn: () => getSavedJobs(params), placeholderData: keepPreviousData });
  const toggle = useToggleSave();

  return (
    <div>
      <PageTitle title="Việc đã lưu" />
      {query.isPending ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState title="Bạn chưa lưu việc làm nào" description="Bấm biểu tượng trái tim ở tin tuyển dụng để lưu lại xem sau." action={<Link to="/viec-lam" className={buttonVariants()}>Tìm việc</Link>} />
      ) : (
        <>
          <ul className="space-y-3">
            {query.data.items.map((j) => (
              <li key={j.id} className={cn('flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4', !j.isOpen && 'opacity-60')}>
                <CompanyLogo name={j.company.name} url={j.company.logoUrl} className="size-12" />
                <div className="min-w-0 flex-1">
                  <Link to={`/viec-lam/${j.slug}`} className="block truncate font-semibold text-slate-900 hover:text-brand-700">{j.title}</Link>
                  <p className="truncate text-sm text-slate-600">{j.company.name}</p>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    <span className="font-medium text-accent-600">{formatSalary(j)}</span>
                    {j.isOpen ? j.dueDate && <Badge tone="brand">{dueLabel(j.dueDate)}</Badge> : <Badge tone="red">Đã ngừng nhận hồ sơ</Badge>}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Bỏ lưu ${j.title}`}
                  loading={toggle.isPending && toggle.variables?.jobId === j.id}
                  onClick={() => toggle.mutate({ jobId: j.id, saved: true }, { onError: (e) => toast.error(getErrorMessage(e)) })}
                >
                  <HeartOff className="size-4" /> Bỏ lưu
                </Button>
              </li>
            ))}
          </ul>
          <Pagination className="mt-6" page={page} totalPages={query.data.meta.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
