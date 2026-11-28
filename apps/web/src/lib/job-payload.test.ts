import { describe, expect, it } from 'vitest';
import type { JobFormValues } from './validation';
import { changedImportantFields, toCreateBody, toPatchBody } from './job-payload';

const v: JobFormValues = {
  categoryId: 20, title: 'Kế toán tổng hợp thuế', description: '<p>Mô tả đủ dài để kiểm tra</p>', requirement: undefined, benefit: undefined,
  level: 'JUNIOR', experienceMin: 1, quantity: 2, salaryMin: 10_000_000, salaryMax: 15_000_000, salaryNegotiable: false,
  workType: 'FULL_TIME', qualification: undefined, workingTime: 'T2-T6', dueDate: '2026-12-20',
  locations: [{ provinceId: 1, address: '1 Láng Hạ' }], skillIds: [3],
};

describe('Dữ liệu gửi API khi lưu tin', () => {
  it('tạo mới: gửi đủ, bỏ trường rỗng', () => {
    const body = toCreateBody(v);
    expect(body).toMatchObject({ categoryId: 20, title: 'Kế toán tổng hợp thuế', salaryNegotiable: false, salaryMin: 10_000_000, locations: v.locations, skillIds: [3] });
    expect('requirement' in body).toBe(false);
  });

  it('sửa: CHỈ gửi trường đã đổi (mô tả không đụng tới thì không gửi → tin đang đăng không bị về chờ duyệt oan)', () => {
    expect(toPatchBody(v, { quantity: true, workingTime: true })).toEqual({ quantity: 2, workingTime: 'T2-T6' });
  });

  it('sửa 1 ô lương → gửi cả bộ 3 trường lương cho nhất quán', () => {
    expect(toPatchBody(v, { salaryMax: true })).toEqual({ salaryMin: 10_000_000, salaryMax: 15_000_000, salaryNegotiable: false });
  });

  it('sửa 1 nơi làm việc (dirty dạng mảng) → gửi cả mảng locations', () => {
    expect(toPatchBody(v, { locations: [{ address: true }] })).toEqual({ locations: v.locations });
  });

  it('xóa trắng yêu cầu ứng viên → gửi chuỗi rỗng để backend xóa', () => {
    expect(toPatchBody(v, { requirement: true })).toEqual({ requirement: '' });
  });

  it('phát hiện trường quan trọng đã đổi (để cảnh báo "tin sẽ về chờ duyệt")', () => {
    expect(changedImportantFields({ quantity: true })).toEqual([]);
    expect(changedImportantFields({ title: true, salaryMin: true })).toEqual(['title', 'salaryMin']);
  });
});
