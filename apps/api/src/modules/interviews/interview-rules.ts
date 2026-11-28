import { BadRequestException, ConflictException } from '@nestjs/common';
import { ApplicationStatus as A } from '../../common/enums.js';
import type { InterviewMode } from './entities/interview.entity.js';

const MIN_LEAD_MS = 30 * 60_000;
const MAX_AHEAD_MS = 60 * 24 * 60 * 60_000;

/** Chỉ hồ sơ "Phù hợp" (sẽ tự chuyển sang Phỏng vấn) hoặc đang "Phỏng vấn" (vòng sau) mới hẹn được. */
export function assertCanSchedule(status: A): void {
  if (status !== A.SHORTLISTED && status !== A.INTERVIEW) {
    throw new ConflictException('Chỉ hẹn phỏng vấn hồ sơ ở trạng thái Phù hợp hoặc Phỏng vấn');
  }
}

export function assertScheduleTime(at: Date, now: Date = new Date()): void {
  const diff = at.getTime() - now.getTime();
  if (Number.isNaN(diff)) throw new BadRequestException('Giờ phỏng vấn không hợp lệ');
  if (diff < MIN_LEAD_MS) throw new BadRequestException('Giờ phỏng vấn phải sau thời điểm hiện tại ít nhất 30 phút');
  if (diff > MAX_AHEAD_MS) throw new BadRequestException('Chỉ hẹn phỏng vấn trong vòng 60 ngày tới');
}

export function assertLocation(mode: InterviewMode, value: string): void {
  if (mode === 'ONLINE') {
    let ok = false;
    try {
      const u = new URL(value);
      ok = (u.protocol === 'http:' || u.protocol === 'https:') && value.length <= 500;
    } catch {
      ok = false;
    }
    if (!ok) throw new BadRequestException('Link phỏng vấn phải bắt đầu bằng http:// hoặc https://');
  } else if (value.length < 5 || value.length > 255) {
    throw new BadRequestException('Địa điểm phỏng vấn phải từ 5 đến 255 ký tự');
  }
}
