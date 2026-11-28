import { ConflictException } from '@nestjs/common';
import { JobStatus } from '../../common/enums.js';

export type JobActor = 'EMPLOYER' | 'ADMIN' | 'SYSTEM';

/**
 * "Máy trạng thái" của tin tuyển dụng: liệt kê TẤT CẢ bước chuyển hợp lệ và ai được làm.
 * Mọi chỗ đổi trạng thái đều đi qua assertJobTransition → không thể có bước chuyển "lạ".
 *
 *   DRAFT ──gửi duyệt──▶ PENDING ──admin duyệt──▶ PUBLISHED ──NTD đóng──▶ CLOSED
 *                          │                         │  └─sửa trường quan trọng─▶ PENDING
 *                          └─admin từ chối─▶ REJECTED └─quá hạn (cron)─▶ EXPIRED
 *   REJECTED ──sửa & gửi lại──▶ PENDING
 */
const TRANSITIONS: Record<JobStatus, Partial<Record<JobStatus, JobActor[]>>> = {
  [JobStatus.DRAFT]: { [JobStatus.PENDING]: ['EMPLOYER'] },
  [JobStatus.REJECTED]: { [JobStatus.PENDING]: ['EMPLOYER'] },
  [JobStatus.PENDING]: { [JobStatus.PUBLISHED]: ['ADMIN'], [JobStatus.REJECTED]: ['ADMIN'] },
  [JobStatus.PUBLISHED]: {
    [JobStatus.CLOSED]: ['EMPLOYER'],
    [JobStatus.EXPIRED]: ['SYSTEM'],
    [JobStatus.PENDING]: ['EMPLOYER'],
  },
  [JobStatus.CLOSED]: {},
  [JobStatus.EXPIRED]: {},
};

export function canTransitionJob(from: JobStatus, to: JobStatus, actor: JobActor): boolean {
  return TRANSITIONS[from]?.[to]?.includes(actor) ?? false;
}

export function assertJobTransition(from: JobStatus, to: JobStatus, actor: JobActor): void {
  if (!canTransitionJob(from, to, actor)) {
    throw new ConflictException(`Không thể chuyển tin từ ${from} sang ${to}`);
  }
}
