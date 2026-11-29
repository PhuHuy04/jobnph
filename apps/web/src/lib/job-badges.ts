import { daysBetween, vnToday } from './vn-date';

export type JobBadge = 'urgent' | 'hot';

/** Ngưỡng lượt xem để coi là tin "HOT" (khoảng 20–25% tin đang đăng trong dữ liệu demo). */
export const HOT_VIEWS = 1500;

export const JOB_BADGE_LABEL: Record<JobBadge, string> = { urgent: 'Gấp', hot: 'Hot' };

/**
 * Nhãn nổi bật của tin, tính từ dữ liệu có sẵn (không cần cột riêng trong DB):
 * GẤP (hạn nộp còn ≤ 7 ngày) > HOT (nhiều lượt xem).
 * Không có nhãn "Mới": danh sách đã xếp tin mới lên đầu, gắn thêm nhãn thì gần như tin nào cũng có → mất tác dụng.
 */
export function jobBadge(
  job: { dueDate: string | null; viewCount: number },
  now: Date = new Date(),
): JobBadge | null {
  const today = vnToday(now);
  if (job.dueDate) {
    const left = daysBetween(today, job.dueDate);
    if (left >= 0 && left <= 7) return 'urgent';
  }
  if (job.viewCount >= HOT_VIEWS) return 'hot';
  return null;
}
