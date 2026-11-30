import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Briefcase, Building2, FileText, Users } from 'lucide-react';
import { Link } from 'react-router';
import { getAdminStats } from '@/api/endpoints/stats';
import { qk } from '@/api/query-keys';
import { BarTable } from '@/components/shared/charts/bar-table';
import { DailyLineChart } from '@/components/shared/charts/line-chart';
import { DaysPicker } from '@/components/shared/days-picker';
import { StatCard } from '@/components/shared/stat-card';
import { PageTitle } from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useStatsDays } from '@/hooks/use-stats-days';
import { formatNumber } from '@/lib/format';

/** /admin — tổng quan hệ thống. Ba chuỗi theo ngày vẽ thành 3 biểu đồ nhỏ riêng (khác thang đo → không gộp 1 trục). */
export function AdminDashboardPage() {
  const [days, setDays] = useStatsDays();
  const q = useQuery({ queryKey: qk.admin.stats(days), queryFn: () => getAdminStats(days), placeholderData: keepPreviousData });

  let body;
  if (q.isPending) body = <LoadingState rows={4} />;
  else if (q.isError) body = <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  else {
    const s = q.data;
    body = (
      <div className="space-y-6">
        <section aria-label="Chờ duyệt" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Chờ duyệt:{' '}
          <Link to="/admin/cong-ty" className="font-semibold underline">{s.pending.companies} công ty</Link>,{' '}
          <Link to="/admin/tin-tuyen-dung" className="font-semibold underline">{s.pending.jobs} tin</Link>
        </section>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard label="Người dùng" value={s.totals.users} hint={`${formatNumber(s.totals.candidates)} ứng viên · ${formatNumber(s.totals.employers)} NTD`} icon={<Users className="size-4" />} />
          <StatCard label="Công ty" value={s.totals.companies} hint={`${formatNumber(s.totals.verifiedCompanies)} đã xác minh`} icon={<Building2 className="size-4" />} />
          <StatCard label="Tin đang mở" value={s.totals.publishedJobs} icon={<Briefcase className="size-4" />} />
          <StatCard label="Hồ sơ ứng tuyển" value={s.totals.applications} icon={<FileText className="size-4" />} />
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <DailyLineChart title="Người dùng mới theo ngày" points={s.newUsersPerDay} unit="người dùng" emptyText="Không có người dùng mới" />
          <DailyLineChart title="Tin mới theo ngày" points={s.newJobsPerDay} unit="tin" emptyText="Không có tin mới" />
          <DailyLineChart title="Hồ sơ ứng tuyển theo ngày" points={s.applicationsPerDay} unit="hồ sơ" emptyText="Chưa có hồ sơ trong khoảng này" />
        </div>
        <BarTable title="Top ngành nghề" valueHeader="Số tin đang mở" rows={s.topCategories.map((c) => ({ key: c.id, label: c.name, value: c.jobCount }))} />
      </div>
    );
  }
  return (
    <div>
      <PageTitle title="Tổng quan hệ thống" actions={<DaysPicker value={days} onChange={setDays} />} />
      {body}
    </div>
  );
}
