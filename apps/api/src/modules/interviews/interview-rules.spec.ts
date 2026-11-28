import { BadRequestException, ConflictException } from '@nestjs/common';
import { ApplicationStatus as A } from '../../common/enums.js';
import { assertCanSchedule, assertLocation, assertScheduleTime } from './interview-rules.js';

describe('Luật hẹn phỏng vấn', () => {
  const now = new Date('2026-11-29T03:00:00Z');
  const plus = (min: number) => new Date(now.getTime() + min * 60_000);

  it('chỉ hẹn được hồ sơ Phù hợp hoặc Phỏng vấn', () => {
    expect(() => assertCanSchedule(A.SHORTLISTED)).not.toThrow();
    expect(() => assertCanSchedule(A.INTERVIEW)).not.toThrow();
    for (const s of [A.APPLIED, A.VIEWED, A.OFFERED, A.HIRED, A.REJECTED, A.WITHDRAWN]) {
      expect(() => assertCanSchedule(s)).toThrow(ConflictException);
    }
    expect(() => assertCanSchedule(A.VIEWED)).toThrow('Chỉ hẹn phỏng vấn hồ sơ ở trạng thái Phù hợp hoặc Phỏng vấn');
  });

  it('giờ hẹn: ít nhất 30 phút nữa, không quá 60 ngày', () => {
    expect(() => assertScheduleTime(plus(30), now)).not.toThrow();
    expect(() => assertScheduleTime(plus(60 * 24 * 60), now)).not.toThrow();
    expect(() => assertScheduleTime(plus(29), now)).toThrow('Giờ phỏng vấn phải sau thời điểm hiện tại ít nhất 30 phút');
    expect(() => assertScheduleTime(plus(-60), now)).toThrow(BadRequestException);
    expect(() => assertScheduleTime(plus(60 * 24 * 60 + 1), now)).toThrow('Chỉ hẹn phỏng vấn trong vòng 60 ngày tới');
  });

  it('online cần link http(s); tại chỗ cần địa chỉ 5–255 ký tự', () => {
    expect(() => assertLocation('ONLINE', 'https://meet.google.com/abc-defg-hij')).not.toThrow();
    expect(() => assertLocation('ONLINE', 'http://zoom.us/j/1')).not.toThrow();
    expect(() => assertLocation('ONLINE', 'abc')).toThrow('Link phỏng vấn phải bắt đầu bằng http:// hoặc https://');
    expect(() => assertLocation('ONLINE', 'javascript:alert(1)')).toThrow(BadRequestException);
    expect(() => assertLocation('ONSITE', 'Tầng 5, 12 Duy Tân, Cầu Giấy')).not.toThrow();
    expect(() => assertLocation('ONSITE', 'abc')).toThrow('Địa điểm phỏng vấn phải từ 5 đến 255 ký tự');
    expect(() => assertLocation('ONSITE', 'x'.repeat(256))).toThrow(BadRequestException);
  });
});
