import { describe, expect, it } from 'vitest';
import type { Notification } from '@/api/schemas/notifications';
import { invalidationsFor } from './notification-effects';

const n = (over: Partial<Notification>): Notification => ({
  id: 1, userId: 2, type: 'APPLICATION_STATUS', title: 't', body: 'b', link: null, data: null, readAt: null, createdAt: '2026-11-29T00:00:00.000Z', ...over,
});

describe('invalidationsFor — thông báo nào làm mới dữ liệu nào', () => {
  it('trạng thái hồ sơ / phỏng vấn → thông báo + danh sách + chi tiết hồ sơ của ứng viên', () => {
    for (const type of ['APPLICATION_STATUS', 'INTERVIEW_SCHEDULED', 'INTERVIEW_UPDATED', 'INTERVIEW_CANCELLED']) {
      const keys = invalidationsFor(n({ type, data: { applicationId: 55 } }));
      expect(keys).toContainEqual(['notifications']);
      expect(keys).toContainEqual(['me', 'applications']);
      expect(keys).toContainEqual(['me', 'application', 55]);
    }
  });
  it('thiếu applicationId → không thêm khóa chi tiết', () => {
    expect(invalidationsFor(n({ type: 'INTERVIEW_SCHEDULED', data: null }))).toEqual([['notifications'], ['me', 'applications']]);
  });
  it('hồ sơ mới → khu NTD; công ty → hồ sơ công ty; tin → tin của NTD', () => {
    expect(invalidationsFor(n({ type: 'APPLICATION_NEW' }))).toEqual([['notifications'], ['employer']]);
    expect(invalidationsFor(n({ type: 'COMPANY_VERIFIED' }))).toEqual([['notifications'], ['employer', 'company']]);
    expect(invalidationsFor(n({ type: 'JOB_REJECTED' }))).toEqual([['notifications'], ['employer', 'jobs'], ['employer', 'job']]);
  });
  it('tin mới của công ty theo dõi / loại chưa biết → chỉ thông báo', () => {
    expect(invalidationsFor(n({ type: 'FOLLOWED_COMPANY_NEW_JOB' }))).toEqual([['notifications']]);
    expect(invalidationsFor(n({ type: 'SOMETHING_NEW' }))).toEqual([['notifications']]);
  });
});
