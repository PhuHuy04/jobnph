import type { ApplicationStatus } from '@/api/schemas/enums';
import type { BadgeTone } from '@/components/ui/badge';
import { labels } from './labels';

/**
 * Luật chuyển trạng thái hồ sơ ứng tuyển — SAO CHÉP từ backend
 * (apps/api/src/modules/applications/application-status.machine.ts) để giao diện chỉ hiện nút hợp lệ.
 * Có test so khớp với hàm thật của backend (application-status.contract.test.ts) → không thể lệch.
 */
const OPEN_FOR_WITHDRAW: ApplicationStatus[] = ['APPLIED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW'];
const OPEN_FOR_REJECT: ApplicationStatus[] = ['APPLIED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED'];
const FORWARD: Partial<Record<ApplicationStatus, ApplicationStatus>> = {
  APPLIED: 'VIEWED',
  VIEWED: 'SHORTLISTED',
  SHORTLISTED: 'INTERVIEW',
  INTERVIEW: 'OFFERED',
  OFFERED: 'HIRED',
};

/** Ứng viên chỉ rút được trước khi nhận lời mời (OFFERED). */
export const canWithdraw = (s: ApplicationStatus) => OPEN_FOR_WITHDRAW.includes(s);

/**
 * Các trạng thái NTD được chọn tiếp theo. KHÔNG bao giờ có VIEWED: backend tự đặt khi NTD mở hồ sơ
 * (ChangeStatusDto không nhận VIEWED).
 */
export function employerNextStatuses(s: ApplicationStatus): ApplicationStatus[] {
  const next = FORWARD[s];
  const out: ApplicationStatus[] = next && next !== 'VIEWED' ? [next] : [];
  if (OPEN_FOR_REJECT.includes(s)) out.push('REJECTED');
  return out;
}

/** Nhãn nút hành động của NTD. */
export const employerActionLabel: Partial<Record<ApplicationStatus, string>> = {
  SHORTLISTED: 'Đưa vào danh sách phù hợp',
  INTERVIEW: 'Mời phỏng vấn',
  OFFERED: 'Gửi lời mời làm việc',
  HIRED: 'Xác nhận đã tuyển',
  REJECTED: 'Từ chối',
};

export const applicationStatusTone: Record<ApplicationStatus, BadgeTone> = {
  APPLIED: 'slate',
  VIEWED: 'brand',
  SHORTLISTED: 'purple',
  INTERVIEW: 'yellow',
  OFFERED: 'accent',
  HIRED: 'green',
  REJECTED: 'red',
  WITHDRAWN: 'slate',
};

/** Hẹn phỏng vấn được khi hồ sơ "Phù hợp" (tự chuyển sang Phỏng vấn) hoặc đang "Phỏng vấn" (vòng sau) — giống backend. */
export const canScheduleInterview = (s: ApplicationStatus) => s === 'SHORTLISTED' || s === 'INTERVIEW';

/** Kéo thẻ trên bảng cột: null = được thả (hoặc thả lại chỗ cũ); chuỗi = lý do không được (hiện toast). */
export function moveError(from: ApplicationStatus, to: ApplicationStatus): string | null {
  if (from === to || employerNextStatuses(from).includes(to)) return null;
  return `Không thể chuyển từ ${labels.applicationStatus[from]} sang ${labels.applicationStatus[to]}`;
}
