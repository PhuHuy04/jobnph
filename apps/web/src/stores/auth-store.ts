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
  setSession: (s: LoginResponse) => void;
  setUser: (u: AuthUser) => void;
  clear: () => void;
};

export const useAuthStore = create<AuthState>()((set) => ({
  status: 'unknown',
  accessToken: null,
  user: null,
  setSession: ({ accessToken, user }) => set({ status: 'authenticated', accessToken, user }),
  setUser: (user) => set({ user }),
  clear: () => set({ status: 'guest', accessToken: null, user: null }),
}));
