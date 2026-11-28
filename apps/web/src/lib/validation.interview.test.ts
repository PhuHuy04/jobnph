import { describe, expect, it } from 'vitest';
import { interviewSchema } from './validation';

const now = new Date('2026-11-29T03:00:00Z'); // 10:00 giờ VN
const ok = { scheduledAt: '2026-12-01T09:00', durationMinutes: '60', mode: 'ONLINE', locationOrLink: 'https://meet.google.com/abc', note: '' };
const firstError = (v: object) => interviewSchema(now).safeParse({ ...ok, ...v }).error?.issues[0].message;

describe('interviewSchema — trùng luật backend (interview-rules.ts)', () => {
  it('hợp lệ → scheduledAt đổi sang ISO UTC theo giờ VN, note rỗng → undefined', () => {
    const r = interviewSchema(now).parse(ok);
    expect(r).toEqual({ scheduledAt: '2026-12-01T02:00:00.000Z', durationMinutes: 60, mode: 'ONLINE', locationOrLink: 'https://meet.google.com/abc', note: undefined });
  });
  it('giờ hẹn: trống / quá khứ / chưa đủ 30 phút / quá 60 ngày', () => {
    expect(firstError({ scheduledAt: '' })).toBe('Vui lòng chọn giờ phỏng vấn');
    expect(firstError({ scheduledAt: '2026-11-29T10:20' })).toBe('Giờ phỏng vấn phải sau thời điểm hiện tại ít nhất 30 phút');
    expect(firstError({ scheduledAt: '2026-11-28T09:00' })).toBe('Giờ phỏng vấn phải sau thời điểm hiện tại ít nhất 30 phút');
    expect(firstError({ scheduledAt: '2027-01-29T10:01' })).toBe('Chỉ hẹn phỏng vấn trong vòng 60 ngày tới');
    expect(firstError({ scheduledAt: '2026-11-29T10:30' })).toBeUndefined();
  });
  it('online cần link http(s); tại chỗ cần địa chỉ 5–255 ký tự', () => {
    expect(firstError({ locationOrLink: 'abc' })).toBe('Link phỏng vấn phải bắt đầu bằng http:// hoặc https://');
    expect(firstError({ locationOrLink: 'javascript:alert(1)' })).toBe('Link phỏng vấn phải bắt đầu bằng http:// hoặc https://');
    expect(firstError({ mode: 'ONSITE', locationOrLink: 'abc' })).toBe('Địa điểm phỏng vấn phải từ 5 đến 255 ký tự');
    expect(firstError({ mode: 'ONSITE', locationOrLink: 'Tầng 5, 12 Duy Tân' })).toBeUndefined();
  });
  it('thời lượng 15–480 phút', () => {
    expect(firstError({ durationMinutes: '10' })).toBe('Thời lượng từ 15 đến 480 phút');
    expect(firstError({ durationMinutes: '500' })).toBe('Thời lượng từ 15 đến 480 phút');
  });
});

describe('[review #4] interviewSchema khi sửa lịch sát giờ', () => {
  it('giữ nguyên giờ cũ (dù chỉ còn 10 phút) → hợp lệ; đổi sang giờ khác quá gần → vẫn lỗi', () => {
    const keepAt = '2026-11-29T03:10:00.000Z'; // 10:10 VN, now = 10:00 VN
    expect(interviewSchema(now, { keepAt }).safeParse({ ...ok, scheduledAt: '2026-11-29T10:10' }).success).toBe(true);
    expect(interviewSchema(now, { keepAt }).safeParse({ ...ok, scheduledAt: '2026-11-29T10:15' }).error?.issues[0].message).toBe('Giờ phỏng vấn phải sau thời điểm hiện tại ít nhất 30 phút');
  });
});
