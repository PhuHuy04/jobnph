// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { canTransitionJob } from '../../../api/src/modules/jobs/job-status.machine';
import { JobStatus } from '@/api/schemas/enums';
import { jobActions } from './job-status';

type BeJob = Parameters<typeof canTransitionJob>[0];

describe('Hành động trên tin tuyển dụng theo trạng thái', () => {
  it.each([
    ['DRAFT', ['edit', 'submit', 'duplicate', 'delete']],
    ['REJECTED', ['edit', 'submit', 'duplicate']],
    ['PENDING', ['duplicate']],
    ['PUBLISHED', ['edit', 'close', 'duplicate', 'viewApplicants']],
    ['CLOSED', ['duplicate', 'viewApplicants']],
    ['EXPIRED', ['duplicate', 'viewApplicants']],
  ] as const)('%s → %o', (s, expected) => expect(jobActions(s)).toEqual(expected));

  it.each(JobStatus.options)('"Gửi duyệt" ở %s khớp luật backend (→ PENDING bởi EMPLOYER, trừ sửa tin đang đăng)', (s) => {
    const be = s !== 'PUBLISHED' && canTransitionJob(s as BeJob, 'PENDING' as BeJob, 'EMPLOYER');
    expect(jobActions(s).includes('submit')).toBe(be);
  });
  it.each(JobStatus.options)('"Đóng tin" ở %s khớp backend', (s) => {
    expect(jobActions(s).includes('close')).toBe(canTransitionJob(s as BeJob, 'CLOSED' as BeJob, 'EMPLOYER'));
  });
});
