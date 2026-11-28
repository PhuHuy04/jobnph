import { toSlug, uniqueSlug } from './slug.js';

describe('toSlug', () => {
  it('bỏ dấu tiếng Việt và nối bằng gạch ngang', () => {
    expect(toSlug('Kế toán - Kiểm toán')).toBe('ke-toan-kiem-toan');
  });
  it('đổi đ → d', () => {
    expect(toSlug('Đồ họa')).toBe('do-hoa');
  });
  it('bỏ ký tự đặc biệt, gộp khoảng trắng', () => {
    expect(toSlug('  C++ / C#   Developer!! ')).toBe('c-c-developer');
  });
});

describe('uniqueSlug', () => {
  it('thêm -2, -3 khi đã tồn tại', async () => {
    const taken = new Set(['ke-toan', 'ke-toan-2']);
    expect(await uniqueSlug('ke-toan', async (s) => taken.has(s))).toBe('ke-toan-3');
  });
  it('giữ nguyên khi chưa tồn tại', async () => {
    expect(await uniqueSlug('moi', async () => false)).toBe('moi');
  });
});
