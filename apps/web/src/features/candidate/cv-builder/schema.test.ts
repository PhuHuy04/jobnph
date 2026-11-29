import { describe, expect, it } from 'vitest';
import { sampleCv } from './sample';
import { cvBuilderSchema, toFormValues } from './schema';

const withExp = (e: Record<string, unknown>) => ({ ...toFormValues(sampleCv), experiences: [{ company: 'A', position: 'B', description: 'x', startDate: '2024-01', endDate: '', ...e }] });

describe('cvBuilderSchema — trùng CvBuilderDataDto của backend', () => {
  it('dữ liệu mẫu đi qua form rồi parse ra đúng như cũ (round-trip)', () => {
    expect(cvBuilderSchema.parse(toFormValues(sampleCv))).toEqual(sampleCv);
  });
  it('bắt đầu sau kết thúc → lỗi; "đang làm" (endDate rỗng) → null', () => {
    expect(cvBuilderSchema.safeParse(withExp({ startDate: '2025-05', endDate: '2024-01' })).error?.issues[0].message).toBe('Thời gian bắt đầu phải trước thời gian kết thúc');
    expect(cvBuilderSchema.parse(withExp({})).experiences[0].endDate).toBeNull();
  });
  it('họ tên, email, điện thoại, mức kỹ năng, link http(s)', () => {
    const base = toFormValues(sampleCv);
    const err = (v: object) => cvBuilderSchema.safeParse({ ...base, ...v }).error?.issues[0].message;
    expect(err({ personal: { ...base.personal, fullName: 'A' } })).toBe('Họ tên từ 2 đến 100 ký tự');
    expect(err({ personal: { ...base.personal, email: 'abc' } })).toBe('Email không hợp lệ');
    expect(err({ personal: { ...base.personal, phone: '12345' } })).toBe('Số điện thoại gồm 10 số, bắt đầu bằng 0');
    expect(err({ skills: [{ name: 'Go', level: 6 }] })).toBe('Mức kỹ năng từ 1 đến 5');
    expect(err({ projects: [{ name: 'X', description: 'y', link: 'javascript:alert(1)' }] })).toBe('Link dự án phải bắt đầu bằng http:// hoặc https://');
  });
  it('ô tuỳ chọn để trống → bỏ hẳn (không gửi chuỗi rỗng)', () => {
    const base = toFormValues(sampleCv);
    const out = cvBuilderSchema.parse({ ...base, objective: '  ', personal: { ...base.personal, phone: '', address: '' } });
    expect(out.objective).toBeUndefined();
    expect(out.personal).not.toHaveProperty('phone');
  });
});
