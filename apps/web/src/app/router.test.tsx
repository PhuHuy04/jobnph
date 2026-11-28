import { matchRoutes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from './router';

/**
 * Các đường dẫn do BACKEND sinh ra (trong thông báo + email). Nếu FE đổi route mà quên,
 * người dùng bấm thông báo sẽ rơi vào trang 404 → test này chặn lại.
 * Nguồn: applications.service.ts, notification-hooks.service.ts, auth.service.ts.
 */
const BACKEND_LINKS = [
  '/ung-vien/viec-da-ung-tuyen/12025',
  '/nha-tuyen-dung/ho-so/12546',
  '/nha-tuyen-dung/cong-ty',
  '/nha-tuyen-dung/tin-tuyen-dung/205305',
  '/xac-minh-email',
  '/dat-lai-mat-khau',
];

describe('Route khớp link của backend', () => {
  it.each(BACKEND_LINKS)('%s khớp 1 route thật (không rơi vào 404)', (path) => {
    const matches = matchRoutes(routes, path);
    expect(matches).not.toBeNull();
    expect(matches!.at(-1)!.route.path).not.toBe('*');
  });

  it('đường dẫn lạ → rơi vào route 404', () => {
    expect(matchRoutes(routes, '/khong-ton-tai')!.at(-1)!.route.path).toBe('*');
  });
});
