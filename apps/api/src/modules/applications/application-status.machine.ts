import { ConflictException } from '@nestjs/common';
import { ApplicationStatus as A } from '../../common/enums.js';

export type ApplicationActor = 'EMPLOYER' | 'CANDIDATE';

/**
 * Vòng đời hồ sơ ứng tuyển:
 *   APPLIED ─NTD mở─▶ VIEWED ─▶ SHORTLISTED ─▶ INTERVIEW ─▶ OFFERED ─▶ HIRED
 *   (mọi trạng thái chưa kết thúc) ──NTD──▶ REJECTED
 *   (trước OFFERED) ──ứng viên──▶ WITHDRAWN
 */
const OPEN_FOR_REJECT = [A.APPLIED, A.VIEWED, A.SHORTLISTED, A.INTERVIEW, A.OFFERED];
const OPEN_FOR_WITHDRAW = [A.APPLIED, A.VIEWED, A.SHORTLISTED, A.INTERVIEW];
const FORWARD: Partial<Record<A, A>> = {
  [A.APPLIED]: A.VIEWED,
  [A.VIEWED]: A.SHORTLISTED,
  [A.SHORTLISTED]: A.INTERVIEW,
  [A.INTERVIEW]: A.OFFERED,
  [A.OFFERED]: A.HIRED,
};
export const FINAL_STATUSES = [A.HIRED, A.REJECTED, A.WITHDRAWN];

export const isFinalStatus = (s: A) => FINAL_STATUSES.includes(s);

export function canTransitionApplication(from: A, to: A, actor: ApplicationActor): boolean {
  if (actor === 'EMPLOYER') {
    return FORWARD[from] === to || (to === A.REJECTED && OPEN_FOR_REJECT.includes(from));
  }
  return to === A.WITHDRAWN && OPEN_FOR_WITHDRAW.includes(from);
}

export function assertApplicationTransition(from: A, to: A, actor: ApplicationActor): void {
  if (!canTransitionApplication(from, to, actor)) {
    throw new ConflictException(`Không thể chuyển hồ sơ từ ${from} sang ${to}`);
  }
}

/** Tiêu đề thông báo gửi ứng viên theo trạng thái mới. */
export const STATUS_NOTICE: Partial<Record<A, string>> = {
  [A.VIEWED]: 'Nhà tuyển dụng đã xem hồ sơ của bạn',
  [A.SHORTLISTED]: 'Hồ sơ của bạn đã vào danh sách phù hợp',
  [A.INTERVIEW]: 'Bạn được mời phỏng vấn',
  [A.OFFERED]: 'Bạn nhận được lời mời làm việc',
  [A.HIRED]: 'Chúc mừng! Bạn đã trúng tuyển',
  [A.REJECTED]: 'Hồ sơ của bạn chưa phù hợp',
};
