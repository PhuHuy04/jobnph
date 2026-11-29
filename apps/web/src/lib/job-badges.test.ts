import { describe, expect, it } from 'vitest';
import { jobBadge } from './job-badges';

const now = new Date('2026-11-30T03:00:00.000Z'); // 10:00 giờ VN
const base = { dueDate: '2026-12-31', viewCount: 100 };

describe('jobBadge — nhãn nổi bật của tin', () => {
  it('hạn nộp còn ≤ 7 ngày → GẤP (ưu tiên cao nhất)', () => {
    expect(jobBadge({ ...base, dueDate: '2026-12-07', viewCount: 5000 }, now)).toBe('urgent');
    expect(jobBadge({ ...base, dueDate: '2026-11-30' }, now)).toBe('urgent');
  });
  it('nhiều lượt xem → HOT', () => {
    expect(jobBadge({ ...base, viewCount: 1500 }, now)).toBe('hot');
    expect(jobBadge({ ...base, viewCount: 1499 }, now)).toBeNull();
  });
  it('ít lượt xem, còn xa hạn → không gắn nhãn', () => {
    expect(jobBadge(base, now)).toBeNull();
  });
  it('đã hết hạn hoặc không có hạn → không gắn GẤP', () => {
    expect(jobBadge({ ...base, dueDate: '2026-11-29' }, now)).toBeNull();
    expect(jobBadge({ ...base, dueDate: null }, now)).toBeNull();
  });
});
