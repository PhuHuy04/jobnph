import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Briefcase, Eye, FileText, TrendingUp } from 'lucide-react';
import { Link } from 'react-router';
import { getEmployerStats } from '@/api/endpoints/stats';
import { qk } from '@/api/query-keys';
import { BarTable } from '@/components/shared/charts/bar-table';
import { DailyLineChart } from '@/components/shared/charts/line-chart';
import { DaysPicker } from '@/components/shared/days-picker';
import { StatCard } from '@/components/shared/stat-card';
import { PageTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useStatsDays } from '@/hooks/use-stats-days';
import { statusBreakdown, sumCounts } from '@/lib/stats';
import { formatNumber } from '@/lib/format';

/** /nha-tuyen-dung — tổng quan tuyển dụng của công ty. */
export function EmployerDashboardPage() {
  const [days, setDays] = useStatsDays();
  const q = useQuery({ queryKey: qk.employer.stats(days), queryFn: () => getEmployerStats(days), placeholderData: keepPreviousData });

  let body;
  if (q.isPending) body = <LoadingState rows={4} />;
  else if (q.isError) body = <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  else {
    const s = q.data;
    const breakdown = statusBreakdown(s.applicationsByStatus);
    const total = breakdown.reduce((a, x) => a + x.count, 0);
    body = (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard label="Tin đang mở" value={s.openJobs} icon={<Briefcase className="size-4" />} />
          <StatCard label="Lượt xem tin" value={s.totalViews} icon={<Eye className="size-4" />} />
          <StatCard label="Tổng hồ sơ" value={total} icon={<FileText className="size-4" />} />
          <StatCard label={`Hồ sơ mới trong ${days} ngày`} value={sumCounts(s.applicationsPerDay)} icon={<TrendingUp className="size-4" />} />
        </div>
        <DailyLineChart title={`Hồ sơ ứng tuyển theo ngày (${days} ngày)`} points={s.applicationsPerDay} unit="hồ sơ" emptyText="Chưa có hồ sơ trong khoảng này" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <BarTable
            title="Hồ sơ theo trạng thái"
            valueHeader="Số hồ sơ"
            rows={breakdown.map((b) => ({ key: b.status, label: b.label, value: b.count, note: `${b.percent}%` }))}
          />
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Tin nhiều hồ sơ nhất</h2>
            {s.topJobs.length === 0 ? (
              <EmptyState title="Chưa có tin tuyển dụng" action={<Link to="/nha-tuyen-dung/tin-tuyen-dung/moi" className="text-sm text-brand-700 hover:underline">Đăng tin đầu tiên</Link>} />
            ) : (
              <ol className="divide-y divide-slate-100 text-sm">
                {s.topJobs.map((j) => (
                  <li key={j.id} className="flex items-center justify-between gap-3 py-2">
                    <Link to={`/nha-tuyen-dung/tin-tuyen-dung/${j.id}/ung-vien`} className="min-w-0 truncate text-brand-700 hover:underline">{j.title}</Link>
                    <span className="shrink-0 text-xs text-slate-500 tabular-nums">{j.applicationCount} hồ sơ · {formatNumber(j.viewCount)} lượt xem</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div>
      <PageTitle title="Tổng quan" description="Số liệu tuyển dụng của công ty bạn." actions={<DaysPicker value={days} onChange={setDays} />} />
      {body}
    </div>
  );
}
