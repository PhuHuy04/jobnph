import { Badge } from '@/components/ui/badge';
import { JOB_BADGE_LABEL, jobBadge } from '@/lib/job-badges';

/** Nhãn HOT / GẤP của một tin — dùng chung ở thẻ tin trang chủ, kết quả tìm kiếm và trang chi tiết. */
export function JobBadgeTag({ job, now, className }: { job: { dueDate: string | null; viewCount: number }; now?: Date; className?: string }) {
  const b = jobBadge(job, now);
  if (!b) return null;
  return (
    <Badge variant="solid" tone={b === 'hot' ? 'red' : 'accent'} className={className}>
      {JOB_BADGE_LABEL[b]}
    </Badge>
  );
}
