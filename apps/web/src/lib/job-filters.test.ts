import { describe, expect, it } from 'vitest';
import { parseJobFilters, toApiParams, toSearchParams } from './job-filters';

describe('Bộ lọc tìm việc ↔ URL', () => {
  it('giá trị sửa tay sai trong URL bị bỏ qua về mặc định (không gửi request 400)', () => {
    expect(parseJobFilters(new URLSearchParams('page=abc&salaryMin=-5&level=XYZ&sort=lol&provinceId=1&workType=REMOTE'))).toEqual({
      provinceId: 1,
      workType: 'REMOTE',
      sort: 'newest',
      page: 1,
    });
  });
  it('đọc đủ mọi bộ lọc hợp lệ', () => {
    expect(parseJobFilters(new URLSearchParams('q=+ke+toan+&categoryId=20&salaryMin=10000000&experienceMax=2&level=SENIOR&sort=salary&page=3'))).toEqual({
      q: 'ke toan',
      categoryId: 20,
      salaryMin: 10_000_000,
      experienceMax: 2,
      level: 'SENIOR',
      sort: 'salary',
      page: 3,
    });
  });
  it('page=0, provinceId=1.5, experienceMax=0 → 0 là hợp lệ cho kinh nghiệm', () => {
    expect(parseJobFilters(new URLSearchParams('page=0&provinceId=1.5&experienceMax=0'))).toEqual({ experienceMax: 0, sort: 'newest', page: 1 });
  });
  it('từ khóa dài quá 100 ký tự bị cắt (backend giới hạn 100)', () => {
    expect(parseJobFilters(new URLSearchParams(`q=${'a'.repeat(150)}`)).q).toHaveLength(100);
  });
  it('toSearchParams bỏ giá trị mặc định và rỗng', () => {
    expect(toSearchParams({ q: 'ke toan', sort: 'newest', page: 1 }).toString()).toBe('q=ke+toan');
    expect(toSearchParams({ sort: 'salary', page: 3, level: 'SENIOR' }).toString()).toBe('level=SENIOR&sort=salary&page=3');
    expect(toSearchParams({ q: '', sort: 'newest', page: 1 }).toString()).toBe('');
  });
  it('toApiParams thêm limit 20', () => {
    expect(toApiParams({ q: 'a', sort: 'newest', page: 2 })).toEqual({ q: 'a', sort: 'newest', page: 2, limit: 20 });
  });
});
