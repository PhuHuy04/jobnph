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

describe('giờ phỏng vấn: ô datetime-local hiểu là giờ Việt Nam', async () => {
  const { vnLocalToIso, isoToVnLocal, vnYmdOf, formatVnTime } = await import('./vn-date');
  it('vnLocalToIso: 09:00 giờ VN = 02:00 UTC; nửa đêm VN = 17:00 UTC hôm trước', () => {
    expect(vnLocalToIso('2026-12-01T09:00')).toBe('2026-12-01T02:00:00.000Z');
    expect(vnLocalToIso('2026-12-01T00:30')).toBe('2026-11-30T17:30:00.000Z');
    expect(vnLocalToIso('abc')).toBeNull();
    expect(vnLocalToIso('')).toBeNull();
  });
  it('isoToVnLocal là chiều ngược (để điền sẵn khi dời lịch)', () => {
    expect(isoToVnLocal('2026-11-30T17:30:00.000Z')).toBe('2026-12-01T00:30');
  });
  it('vnYmdOf / formatVnTime theo giờ VN (nhóm lịch theo ngày)', () => {
    expect(vnYmdOf('2026-11-30T17:30:00.000Z')).toBe('2026-12-01');
    expect(formatVnTime('2026-12-01T02:05:00.000Z')).toBe('09:05');
  });
});
