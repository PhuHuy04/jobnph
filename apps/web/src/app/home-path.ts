import type { UserRole } from '@/api/schemas/enums';

/** Trang "nhà" của từng vai trò — nơi đến sau khi đăng nhập. */
export function homePathFor(role: UserRole): string {
  switch (role) {
    case 'CANDIDATE':
      return '/ung-vien/viec-da-ung-tuyen';
    case 'EMPLOYER':
      return '/nha-tuyen-dung/tin-tuyen-dung';
    case 'ADMIN':
      return '/admin/cong-ty';
  }
}

/** Trang thông báo theo vai trò (admin không nhận thông báo ở Lớp 1). */
export function notificationsPathFor(role: UserRole): string | null {
  if (role === 'CANDIDATE') return '/ung-vien/thong-bao';
  if (role === 'EMPLOYER') return '/nha-tuyen-dung/thong-bao';
  return null;
}
