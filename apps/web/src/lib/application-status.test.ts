import { describe, expect, it } from 'vitest';
import { canWithdraw } from './application-status';

describe('Ứng viên rút hồ sơ (spec §7.4: trước OFFERED)', () => {
  it.each(['APPLIED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW'] as const)('%s → được rút', (s) => expect(canWithdraw(s)).toBe(true));
  it.each(['OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN'] as const)('%s → không được rút', (s) => expect(canWithdraw(s)).toBe(false));
});

describe('moveError — kéo thả trên bảng cột', async () => {
  const { moveError } = await import('./application-status');
  it('bước hợp lệ → null; cùng cột → null', () => {
    expect(moveError('SHORTLISTED', 'INTERVIEW')).toBeNull();
    expect(moveError('VIEWED', 'REJECTED')).toBeNull();
    expect(moveError('VIEWED', 'VIEWED')).toBeNull();
  });
  it('bước không hợp lệ → câu báo lỗi tiếng Việt', () => {
    expect(moveError('APPLIED', 'HIRED')).toBe('Không thể chuyển từ Đã nộp sang Đã tuyển');
    expect(moveError('INTERVIEW', 'VIEWED')).toBe('Không thể chuyển từ Phỏng vấn sang NTD đã xem');
    expect(moveError('HIRED', 'REJECTED')).toBe('Không thể chuyển từ Đã tuyển sang Từ chối');
  });
});
