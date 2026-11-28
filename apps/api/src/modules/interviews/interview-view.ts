import type { Interview } from './entities/interview.entity.js';

/** Hình dạng Interview trả cho client (bỏ cột audit nội bộ). */
export function interviewView(i: Interview) {
  return {
    id: i.id,
    applicationId: i.applicationId,
    scheduledAt: i.scheduledAt,
    durationMinutes: i.durationMinutes,
    mode: i.mode,
    locationOrLink: i.locationOrLink,
    note: i.note,
    status: i.status,
    cancelReason: i.cancelReason,
    createdAt: i.createdAt,
    modifiedAt: i.modifiedAt,
  };
}
