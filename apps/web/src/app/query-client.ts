import { QueryClient } from '@tanstack/react-query';
import { apiStatus, isTimeout } from '@/api/errors';
import { bindCacheToSession } from './session-cache';

/**
 * Cấu hình TanStack Query cho cả app:
 * - staleTime 30s: dữ liệu vừa tải coi là "còn mới", chuyển trang qua lại không gọi API lại liên tục.
 * - retry: chỉ thử lại lỗi mạng/5xx tối đa 1 lần; lỗi 4xx (sai quyền, không tồn tại) thử lại vô ích.
 *   Quá thời gian chờ (20 giây) thì không thử lại tự động: hiện lỗi + nút "Thử lại" ngay, không bắt chờ 40 giây.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => {
        const status = apiStatus(error);
        return count < 1 && !isTimeout(error) && (status === null || status >= 500);
      },
    },
    mutations: {
      // Mất mạng: báo lỗi ngay ("Bạn đang mất kết nối mạng…") thay vì âm thầm treo nút và tự gửi lại
      // về sau — người dùng không bị bất ngờ vì một đơn ứng tuyển/tin đăng tự gửi đi khi có mạng.
      networkMode: 'always',
    },
  },
});

// Đổi người dùng → xóa cache của người cũ (mọi đường: đăng xuất, bị khóa, refresh hết hạn…)
bindCacheToSession(queryClient);
