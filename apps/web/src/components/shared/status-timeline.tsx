import type { StatusHistory } from '@/api/schemas/applications';
import { formatDate } from '@/lib/format';
import { labels } from '@/lib/labels';
import { ApplicationStatusBadge } from './status-badge';

/** Lịch sử đổi trạng thái hồ sơ (bảng application_status_history), mới nhất ở trên. */
export function StatusTimeline({ history }: { history: StatusHistory[] }) {
  const items = [...history].reverse();
  return (
    <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
      {items.map((h, i) => (
        <li key={i} className="relative">
          <span className="absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-white bg-brand-600 ring-2 ring-brand-100" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-2">
            <ApplicationStatusBadge status={h.toStatus} />
            <time className="text-xs text-slate-500">{formatDate(h.createdAt)}</time>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {h.fromStatus ? `${labels.applicationStatus[h.fromStatus]} → ${labels.applicationStatus[h.toStatus]}` : 'Nộp hồ sơ'}
          </p>
          {h.note && <p className="mt-1 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{h.note}</p>}
        </li>
      ))}
    </ol>
  );
}
