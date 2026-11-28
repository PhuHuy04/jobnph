import { QueryClient } from '@tanstack/react-query';
import { apiStatus } from '@/api/errors';
import { bindCacheToSession } from './session-cache';

/**
 * Cấu hình TanStack Query cho cả app:
 * - staleTime 30s: dữ liệu vừa tải coi là "còn mới", chuyển trang qua lại không gọi API lại liên tục.
 * - retry: chỉ thử lại lỗi mạng/5xx tối đa 1 lần; lỗi 4xx (sai quyền, không tồn tại) thử lại vô ích.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => {
        const status = apiStatus(error);
        return count < 1 && (status === null || status >= 500);
      },
    },
  },
});

// Đổi người dùng → xóa cache của người cũ (mọi đường: đăng xuất, bị khóa, refresh hết hạn…)
bindCacheToSession(queryClient);
