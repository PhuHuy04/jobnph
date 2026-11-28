import type { QueryKey } from '@tanstack/react-query';
import type { Notification } from '@/api/schemas/notifications';
import { qk } from '@/api/query-keys';

const APPLICATION_TYPES = new Set(['APPLICATION_STATUS', 'INTERVIEW_SCHEDULED', 'INTERVIEW_UPDATED', 'INTERVIEW_CANCELLED']);

/**
 * Nhận 1 thông báo realtime → những cache nào đã cũ và cần tải lại.
 * Hàm thuần (không gọi API) để test dễ; RealtimeProvider gọi invalidateQueries cho từng khóa.
 */
export function invalidationsFor(n: Notification): QueryKey[] {
  const keys: QueryKey[] = [qk.notifications.all];
  if (APPLICATION_TYPES.has(n.type)) {
    keys.push(['me', 'applications']);
    const id = n.data?.applicationId;
    if (typeof id === 'number') keys.push(qk.me.application(id));
  } else if (n.type === 'APPLICATION_NEW') {
    keys.push(qk.employer.all);
  } else if (n.type.startsWith('COMPANY_')) {
    keys.push(qk.employer.company);
  } else if (n.type.startsWith('JOB_')) {
    keys.push(['employer', 'jobs'], ['employer', 'job']);
  }
  return keys;
}
