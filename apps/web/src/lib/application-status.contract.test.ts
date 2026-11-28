// @vitest-environment node
import { describe, expect, it } from 'vitest';
// Import THẲNG hàm luật của backend: FE và BE phải cùng một luật, lệch là test đỏ.
import { canTransitionApplication } from '../../../api/src/modules/applications/application-status.machine';
import { ApplicationStatus } from '@/api/schemas/enums';
import { canWithdraw, employerNextStatuses } from './application-status';

const ALL = ApplicationStatus.options;
type BeStatus = Parameters<typeof canTransitionApplication>[0];

describe('Máy trạng thái hồ sơ: FE khớp 100% backend', () => {
  it.each(ALL)('nút của NTD ở trạng thái %s = đúng các bước backend cho phép (trừ VIEWED tự động)', (from) => {
    const be = ALL.filter((to) => to !== 'VIEWED' && canTransitionApplication(from as BeStatus, to as BeStatus, 'EMPLOYER'));
    expect([...employerNextStatuses(from)].sort()).toEqual([...be].sort());
  });
  it.each(ALL)('ứng viên rút hồ sơ ở %s: FE khớp backend', (from) => {
    expect(canWithdraw(from)).toBe(canTransitionApplication(from as BeStatus, 'WITHDRAWN' as BeStatus, 'CANDIDATE'));
  });
});
