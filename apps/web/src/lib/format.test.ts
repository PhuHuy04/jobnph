import { describe, expect, it } from 'vitest';
import { dueLabel, formatDate, formatSalary, formatVnd } from './format';

const s = (salaryMin: number | null, salaryMax: number | null, salaryNegotiable = false) => ({ salaryMin, salaryMax, salaryNegotiable });

describe('formatSalary', () => {
  it.each([
    [s(15_000_000, 19_000_000), '15 - 19 triệu'],
    [s(null, null, true), 'Thỏa thuận'],
    [s(15_000_000, null), 'Từ 15 triệu'],
    [s(null, 20_000_000), 'Đến 20 triệu'],
    [s(7_500_000, 9_000_000), '7,5 - 9 triệu'],
    [s(20_000_000, 20_000_000), '20 triệu'],
    [s(null, null), 'Thỏa thuận'],
    [s(500_000, 900_000), '0,5 - 0,9 triệu'],
  ])('%o → %s', (input, expected) => expect(formatSalary(input)).toBe(expected));
});

describe('ngày tháng', () => {
  it('formatDate → dd/MM/yyyy theo giờ VN', () => {
    expect(formatDate('2026-11-28T17:30:00Z')).toBe('29/11/2026');
    expect(formatDate('2026-12-31')).toBe('31/12/2026');
  });
  it('formatVnd', () => expect(formatVnd(18_000_000)).toBe('18.000.000 ₫'));
  it.each([
    ['2026-12-03', 'Còn 5 ngày'],
    ['2026-11-29', 'Còn 1 ngày'],
    ['2026-11-28', 'Hạn cuối hôm nay'],
    ['2026-11-27', 'Đã hết hạn'],
  ])('dueLabel(%s) lúc 10:00 ngày 28/11 giờ VN → %s', (due, expected) => {
    expect(dueLabel(due, new Date('2026-11-28T03:00:00Z'))).toBe(expected);
  });
});
