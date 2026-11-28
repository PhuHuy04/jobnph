import { ConflictException } from '@nestjs/common';
import { ApplicationStatus as A } from '../../common/enums.js';
import { assertApplicationTransition, isFinalStatus, type ApplicationActor } from './application-status.machine.js';

const valid: [A, A, ApplicationActor][] = [
  [A.APPLIED, A.VIEWED, 'EMPLOYER'],
  [A.VIEWED, A.SHORTLISTED, 'EMPLOYER'],
  [A.SHORTLISTED, A.INTERVIEW, 'EMPLOYER'],
  [A.INTERVIEW, A.OFFERED, 'EMPLOYER'],
  [A.OFFERED, A.HIRED, 'EMPLOYER'],
  ...[A.APPLIED, A.VIEWED, A.SHORTLISTED, A.INTERVIEW, A.OFFERED].map(
    (s) => [s, A.REJECTED, 'EMPLOYER'] as [A, A, ApplicationActor],
  ),
  ...[A.APPLIED, A.VIEWED, A.SHORTLISTED, A.INTERVIEW].map(
    (s) => [s, A.WITHDRAWN, 'CANDIDATE'] as [A, A, ApplicationActor],
  ),
];

describe('assertApplicationTransition', () => {
  it.each(valid)('%s → %s bởi %s hợp lệ', (from, to, actor) => {
    expect(() => assertApplicationTransition(from, to, actor)).not.toThrow();
  });

  it('không nhảy cóc APPLIED → HIRED', () => {
    expect(() => assertApplicationTransition(A.APPLIED, A.HIRED, 'EMPLOYER')).toThrow(ConflictException);
  });

  it('ứng viên không rút khi đã có offer', () => {
    expect(() => assertApplicationTransition(A.OFFERED, A.WITHDRAWN, 'CANDIDATE')).toThrow(ConflictException);
  });

  it('ứng viên không được tự từ chối', () => {
    expect(() => assertApplicationTransition(A.APPLIED, A.REJECTED, 'CANDIDATE')).toThrow(ConflictException);
  });

  it('NTD không rút hồ sơ thay ứng viên', () => {
    expect(() => assertApplicationTransition(A.APPLIED, A.WITHDRAWN, 'EMPLOYER')).toThrow(ConflictException);
  });

  it.each([A.HIRED, A.REJECTED, A.WITHDRAWN])('từ trạng thái kết thúc %s không đi đâu được', (from) => {
    expect(isFinalStatus(from)).toBe(true);
    for (const to of Object.values(A)) {
      for (const actor of ['EMPLOYER', 'CANDIDATE'] as ApplicationActor[]) {
        expect(() => assertApplicationTransition(from, to, actor)).toThrow(ConflictException);
      }
    }
  });
});
