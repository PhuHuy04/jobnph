import { CalendarClock, Link2, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Interview } from '@/api/schemas/applications';
import { Badge } from '@/components/ui/badge';
import { formatVnDateTime } from '@/lib/vn-date';

export const INTERVIEW_MODE_LABEL = { ONLINE: 'Online', ONSITE: 'Tại công ty' } as const;

/** Lịch còn hiệu lực và chưa diễn ra → còn dời/hủy được. */
export const isActiveInterview = (iv: Pick<Interview, 'status' | 'scheduledAt'>, now = Date.now()) =>
  iv.status === 'SCHEDULED' && new Date(iv.scheduledAt).getTime() > now;

type Props = { interviews: Interview[]; actions?: (iv: Interview) => ReactNode; empty?: string };

/** Danh sách lịch phỏng vấn của 1 hồ sơ (dùng cho cả ứng viên và NTD). */
export function InterviewList({ interviews, actions, empty = 'Chưa có lịch phỏng vấn.' }: Props) {
  if (!interviews.length) return <p className="text-sm text-slate-500">{empty}</p>;
  return (
    <ul className="space-y-3" aria-label="Lịch phỏng vấn">
      {interviews.map((iv) => {
        const cancelled = iv.status === 'CANCELLED';
        const past = !cancelled && new Date(iv.scheduledAt).getTime() <= Date.now();
        return (
          <li key={iv.id} className={`rounded-lg border p-3 text-sm ${cancelled ? 'border-slate-200 bg-slate-50 text-slate-500' : 'border-brand-100 bg-brand-50/40'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={`inline-flex items-center gap-1.5 font-semibold ${cancelled ? 'line-through' : 'text-slate-900'}`}>
                <CalendarClock className="size-4" aria-hidden="true" />
                {formatVnDateTime(iv.scheduledAt)} · {iv.durationMinutes} phút
              </p>
              <div className="flex items-center gap-2">
                <Badge tone={iv.mode === 'ONLINE' ? 'purple' : 'brand'}>{INTERVIEW_MODE_LABEL[iv.mode]}</Badge>
                {cancelled && <Badge tone="red">Đã hủy</Badge>}
                {past && <Badge tone="slate">Đã diễn ra</Badge>}
              </div>
            </div>
            <p className="mt-1.5 inline-flex items-start gap-1.5 break-all">
              {iv.mode === 'ONLINE' ? (
                <>
                  <Link2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {cancelled ? iv.locationOrLink : (
                    <a href={iv.locationOrLink} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline">{iv.locationOrLink}</a>
                  )}
                </>
              ) : (
                <>
                  <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {iv.locationOrLink}
                </>
              )}
            </p>
            {iv.note && <p className="mt-1 whitespace-pre-line text-slate-600">{iv.note}</p>}
            {cancelled && iv.cancelReason && <p className="mt-1 text-red-700">Lý do hủy: {iv.cancelReason}</p>}
            {actions && isActiveInterview(iv) && <div className="mt-2 flex gap-2">{actions(iv)}</div>}
          </li>
        );
      })}
    </ul>
  );
}
