import { addDays, vnToday } from './vn-date.js';

describe('vnToday', () => {
  it('17:30 UTC ngày 28 = 00:30 ngày 29 giờ VN', () => {
    expect(vnToday(new Date('2026-11-28T17:30:00Z'))).toBe('2026-11-29');
  });
  it('16:59:59 UTC ngày 28 = 23:59:59 ngày 28 giờ VN', () => {
    expect(vnToday(new Date('2026-11-28T16:59:59Z'))).toBe('2026-11-28');
  });
});

describe('addDays', () => {
  it('cộng qua tháng', () => expect(addDays('2026-11-28', 5)).toBe('2026-12-03'));
  it('trừ ngày', () => expect(addDays('2026-03-01', -1)).toBe('2026-02-28'));
});

describe('formatVnDateTime', () => {
  it('đổi sang giờ VN (UTC+7), định dạng HH:mm, dd/MM/yyyy', async () => {
    const { formatVnDateTime } = await import('./vn-date.js');
    expect(formatVnDateTime(new Date('2026-12-01T02:00:00Z'))).toBe('09:00, 01/12/2026');
    expect(formatVnDateTime(new Date('2026-11-30T17:30:00Z'))).toBe('00:30, 01/12/2026');
  });
});
