import { useQuery } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import { Link } from 'react-router';
import { getEmployerInterviews } from '@/api/endpoints/employer';
import { qk } from '@/api/query-keys';
import type { EmployerInterviewItem } from '@/api/schemas/applications';
import { INTERVIEW_MODE_LABEL } from '@/lib/interviews';
import { Badge } from '@/components/ui/badge';
import { Card, PageTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { formatDate } from '@/lib/format';
import { addDays, formatVnTime, vnToday, vnYmdOf } from '@/lib/vn-date';

const WEEKDAY = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const dayTitle = (ymd: string, today: string) => {
  const wd = WEEKDAY[new Date(`${ymd}T00:00:00Z`).getUTCDay()];
  const rel = ymd === today ? ' (hôm nay)' : ymd === addDays(today, 1) ? ' (ngày mai)' : '';
  return `${wd}, ${formatDate(ymd)}${rel}`;
};

/** Nhóm lịch theo ngày giờ VN, giữ thứ tự giờ hẹn server đã sắp. */
function groupByVnDay(items: EmployerInterviewItem[]): [string, EmployerInterviewItem[]][] {
  const map = new Map<string, EmployerInterviewItem[]>();
  for (const it of items) {
    const d = vnYmdOf(it.scheduledAt);
    map.set(d, [...(map.get(d) ?? []), it]);
  }
  return [...map.entries()];
}

/** /nha-tuyen-dung/lich-phong-van — lịch 30 ngày tới của cả công ty. */
export function EmployerInterviewsPage() {
  const q = useQuery({ queryKey: qk.employer.interviews({}), queryFn: () => getEmployerInterviews() });
  const today = vnToday();
  let body;
  if (q.isPending) body = <LoadingState rows={4} />;
  else if (q.isError) body = <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  else if (!q.data.items.length) body = <EmptyState title="Chưa có lịch phỏng vấn trong 30 ngày tới" description="Mở hồ sơ ứng viên ở trạng thái Phù hợp để hẹn phỏng vấn." />;
  else
    body = (
      <div className="space-y-6">
        {groupByVnDay(q.data.items).map(([day, items]) => (
          <section key={day} aria-label={dayTitle(day, today)}>
            <h2 className="mb-2 text-sm font-semibold text-slate-700">{dayTitle(day, today)}</h2>
            <Card className="divide-y divide-slate-100 p-0">
              {items.map((it) => (
                <div key={it.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 text-sm ${it.status === 'CANCELLED' ? 'opacity-60' : ''}`}>
                  <span className="inline-flex w-16 shrink-0 items-center gap-1 self-start font-semibold text-slate-900 sm:w-24 sm:self-center">
                    <CalendarClock className="size-4 text-brand-600" aria-hidden="true" />
                    {formatVnTime(it.scheduledAt)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link to={`/nha-tuyen-dung/ho-so/${it.application.id}`} className="font-medium text-brand-700 hover:underline">
                      {it.candidate.fullName}
                    </Link>
                    <p className="truncate text-xs text-slate-500">{it.job.title} · {it.durationMinutes} phút</p>
                  </div>
                  <div className="flex basis-full gap-1 pl-[4.75rem] sm:basis-auto sm:pl-0">
                    <Badge tone={it.mode === 'ONLINE' ? 'purple' : 'brand'}>{INTERVIEW_MODE_LABEL[it.mode]}</Badge>
                    {it.status === 'CANCELLED' && <Badge tone="red">Đã hủy</Badge>}
                  </div>
                </div>
              ))}
            </Card>
          </section>
        ))}
      </div>
    );
  return (
    <div>
      <PageTitle title="Lịch phỏng vấn" description="Các buổi phỏng vấn trong 30 ngày tới (giờ Việt Nam)." />
      {body}
    </div>
  );
}
