import { describe, expect, it } from 'vitest';
import { formatDayLabel, statusBreakdown, sumCounts } from './stats';

const zero = { APPLIED: 0, VIEWED: 0, SHORTLISTED: 0, INTERVIEW: 0, OFFERED: 0, HIRED: 0, REJECTED: 0, WITHDRAWN: 0 };

describe('lib/stats', () => {
  it('formatDayLabel: YYYY-MM-DD → dd/MM', () => {
    expect(formatDayLabel('2026-11-28')).toBe('28/11');
  });
  it('statusBreakdown: phần trăm làm tròn nhưng tổng đúng 100 (phần dư lớn nhất)', () => {
    const r = statusBreakdown({ ...zero, APPLIED: 1, VIEWED: 1, SHORTLISTED: 1 });
    expect(r.reduce((a, x) => a + x.percent, 0)).toBe(100);
    expect(r.map((x) => x.percent).filter(Boolean).sort()).toEqual([33, 33, 34]);
    expect(r[0]).toMatchObject({ status: 'APPLIED', label: 'Đã nộp', count: 1 });
    expect(r).toHaveLength(8);
  });
  it('statusBreakdown: toàn 0 → mọi phần trăm 0 (không chia cho 0)', () => {
    expect(statusBreakdown(zero).every((x) => x.percent === 0)).toBe(true);
  });
  it('sumCounts cộng các điểm theo ngày', () => {
    expect(sumCounts([{ date: '2026-11-01', count: 2 }, { date: '2026-11-02', count: 3 }])).toBe(5);
  });
});
