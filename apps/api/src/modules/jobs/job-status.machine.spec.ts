import { ConflictException } from '@nestjs/common';
import { JobStatus as S } from '../../common/enums.js';
import { assertJobTransition, type JobActor } from './job-status.machine.js';

const valid: [S, S, JobActor][] = [
  [S.DRAFT, S.PENDING, 'EMPLOYER'],
  [S.REJECTED, S.PENDING, 'EMPLOYER'],
  [S.PENDING, S.PUBLISHED, 'ADMIN'],
  [S.PENDING, S.REJECTED, 'ADMIN'],
  [S.PUBLISHED, S.CLOSED, 'EMPLOYER'],
  [S.PUBLISHED, S.EXPIRED, 'SYSTEM'],
  [S.PUBLISHED, S.PENDING, 'EMPLOYER'],
];

describe('assertJobTransition', () => {
  it.each(valid)('%s → %s bởi %s là hợp lệ', (from, to, actor) => {
    expect(() => assertJobTransition(from, to, actor)).not.toThrow();
  });

  it('NTD không được tự đăng tin (DRAFT → PUBLISHED)', () => {
    expect(() => assertJobTransition(S.DRAFT, S.PUBLISHED, 'EMPLOYER')).toThrow(ConflictException);
  });

  it('NTD không được tự duyệt (PENDING → PUBLISHED)', () => {
    expect(() => assertJobTransition(S.PENDING, S.PUBLISHED, 'EMPLOYER')).toThrow(ConflictException);
  });

  it.each(['EMPLOYER', 'ADMIN', 'SYSTEM'] as JobActor[])('CLOSED → PUBLISHED bị cấm với %s', (actor) => {
    expect(() => assertJobTransition(S.CLOSED, S.PUBLISHED, actor)).toThrow(ConflictException);
  });

  it('thông báo lỗi tiếng Việt', () => {
    expect(() => assertJobTransition(S.EXPIRED, S.CLOSED, 'EMPLOYER')).toThrow('Không thể chuyển tin từ EXPIRED sang CLOSED');
  });
});
