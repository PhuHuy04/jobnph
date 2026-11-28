import type { QueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth-store';

/**
 * Cache của TanStack Query gắn với NGƯỜI đang đăng nhập: khi người dùng đổi (đăng xuất, bị khóa,
 * đổi mật khẩu ở nơi khác, refresh hết hạn, đăng nhập tài khoản khác) → xóa sạch cache.
 * Không có bước này, người sau dùng chung máy có thể thấy hồ sơ / CV / hồ sơ ứng tuyển của người trước
 * (khóa cache như ['me','profile'] không chứa id người dùng).
 */
export function bindCacheToSession(queryClient: QueryClient): () => void {
  let currentUserId = useAuthStore.getState().user?.id ?? null;
  return useAuthStore.subscribe((state) => {
    const next = state.user?.id ?? null;
    if (next !== currentUserId) {
      currentUserId = next;
      queryClient.clear();
    }
  });
}
