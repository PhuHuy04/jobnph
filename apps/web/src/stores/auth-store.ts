import { create } from 'zustand';
import type { AuthUser, LoginResponse } from '@/api/schemas/auth';

/**
 * Trạng thái đăng nhập — CHỈ nằm trong bộ nhớ (không localStorage):
 * - access token sống 15 phút, mất khi tải lại trang → khôi phục bằng cookie refresh (httpOnly, JS không đọc được).
 * - nhờ vậy mã độc (XSS) không thể lấy cắp token lưu lâu dài.
 *
 * status: 'unknown' = vừa mở app, chưa hỏi server; 'guest' = chưa đăng nhập; 'authenticated' = đã đăng nhập.
 */
type AuthState = {
  status: 'unknown' | 'guest' | 'authenticated';
  accessToken: string | null;
  user: AuthUser | null;
  /** Đăng xuất CHỦ ĐỘNG tới một trang cụ thể (vd sau khi xóa tài khoản → '/'), thay vì trang đăng nhập. */
  leaveTo: string | null;
  setSession: (s: LoginResponse) => void;
  setUser: (u: AuthUser) => void;
  clear: (leaveTo?: string) => void;
};

export const useAuthStore = create<AuthState>()((set) => ({
  status: 'unknown',
  accessToken: null,
  user: null,
  leaveTo: null,
  setSession: ({ accessToken, user }) => set({ status: 'authenticated', accessToken, user, leaveTo: null }),
  setUser: (user) => set({ user }),
  clear: (leaveTo) => set({ status: 'guest', accessToken: null, user: null, leaveTo: leaveTo ?? null }),
}));
