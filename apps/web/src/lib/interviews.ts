import type { Interview } from '@/api/schemas/applications';

export const INTERVIEW_MODE_LABEL = { ONLINE: 'Online', ONSITE: 'Tại công ty' } as const;

/** Lịch còn hiệu lực và chưa diễn ra → còn dời/hủy được. */
export const isActiveInterview = (iv: Pick<Interview, 'status' | 'scheduledAt'>, now = Date.now()) =>
  iv.status === 'SCHEDULED' && new Date(iv.scheduledAt).getTime() > now;
