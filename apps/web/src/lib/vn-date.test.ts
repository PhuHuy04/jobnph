import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, vnToday } from './vn-date';

describe('ngày theo giờ Việt Nam (Asia/Ho_Chi_Minh)', () => {
  it('00:30 sáng 29/11 giờ VN (= 17:30 ngày 28 giờ UTC) đã là ngày 29', () => {
    expect(vnToday(new Date('2026-11-28T17:30:00Z'))).toBe('2026-11-29');
  });
  it('23:59 giờ VN ngày 28 vẫn là ngày 28', () => {
    expect(vnToday(new Date('2026-11-28T16:59:00Z'))).toBe('2026-11-28');
  });
  it('addDays qua tháng/năm', () => {
    expect(addDays('2026-11-28', 90)).toBe('2027-02-26');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('daysBetween', () => expect(daysBetween('2026-11-28', '2026-12-03')).toBe(5));
});
