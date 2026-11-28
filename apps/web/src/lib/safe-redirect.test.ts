import { describe, expect, it } from 'vitest';
import { safeRedirect } from './safe-redirect';

describe('safeRedirect — chống open redirect sau đăng nhập', () => {
  it.each([
    ['/ung-vien/cv?x=1', '/ung-vien/cv?x=1'],
    ['/viec-lam/abc#top', '/viec-lam/abc#top'],
    ['//evil.com', '/'],
    ['https://evil.com', '/'],
    ['/\\evil.com', '/'],
    ['\\\\evil.com', '/'],
    ['javascript:alert(1)', '/'],
    [' /ung-vien', '/'],
    ['', '/'],
    [null, '/'],
  ])('%s → %s', (raw, expected) => expect(safeRedirect(raw, '/')).toBe(expected));

  it('dùng fallback khi không hợp lệ', () => expect(safeRedirect(null, '/a')).toBe('/a'));
});
