import type { JobStatus } from '@/api/schemas/enums';

export type JobAction = 'edit' | 'submit' | 'close' | 'duplicate' | 'delete' | 'viewApplicants';

/**
 * Các nút NTD được bấm trên 1 tin, theo đúng luật backend:
 * - sửa: DRAFT/REJECTED/PUBLISHED (jobs.service.update)
 * - gửi duyệt: DRAFT/REJECTED → PENDING; đóng: PUBLISHED → CLOSED (job-status.machine)
 * - xóa: chỉ DRAFT; nhân bản: mọi trạng thái
 */
const ACTIONS: Record<JobStatus, JobAction[]> = {
  DRAFT: ['edit', 'submit', 'duplicate', 'delete'],
  REJECTED: ['edit', 'submit', 'duplicate'],
  PENDING: ['duplicate'],
  PUBLISHED: ['edit', 'close', 'duplicate', 'viewApplicants'],
  CLOSED: ['duplicate', 'viewApplicants'],
  EXPIRED: ['duplicate', 'viewApplicants'],
};

export const jobActions = (s: JobStatus): JobAction[] => ACTIONS[s];

/** Trường "quan trọng": sửa khi tin đang đăng → tin quay về chờ duyệt (IMPORTANT_FIELDS ở backend). */
export const IMPORTANT_JOB_FIELDS = ['title', 'description', 'salaryMin', 'salaryMax', 'salaryNegotiable'] as const;
