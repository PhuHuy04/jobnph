import { useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { toast } from 'sonner';
import { refreshSession } from '@/api/client';
import { Notification } from '@/api/schemas/notifications';
import { qk } from '@/api/query-keys';
import { useAuthStore } from '@/stores/auth-store';
import { invalidationsFor } from './notification-effects';
import { createSocket, type SocketFactory } from './socket';

/** Mặc định điều hướng bằng router của app (provider nằm ngoài RouterProvider nên không dùng useNavigate). */
const defaultNavigate = (to: string) => {
  void import('@/app/router').then((m) => m.router.navigate(to));
};

type Props = { children: ReactNode; socketFactory?: SocketFactory; navigate?: (to: string) => void };

/**
 * Giữ 1 kết nối Socket.IO khi đã đăng nhập:
 * - nhận 'notification' → làm mới cache liên quan + toast (bấm "Xem" để mở link);
 * - 'ready' (vừa vào phòng, kể cả sau khi mất mạng) → làm mới số chưa đọc vì có thể đã lỡ thông báo;
 * - token hết hạn (server gửi 'error' / connect_error) → làm mới phiên 1 lần rồi kết nối lại;
 * - đăng xuất hoặc đổi tài khoản → ngắt kết nối cũ.
 */
export function RealtimeProvider({ children, socketFactory = createSocket, navigate = defaultNavigate }: Props) {
  const queryClient = useQueryClient();
  const status = useAuthStore((s) => s.status);
  const userId = useAuthStore((s) => s.user?.id);

  useEffect(() => {
    if (status !== 'authenticated' || userId == null) return;
    const socket = socketFactory(() => useAuthStore.getState().accessToken);
    let retried = false;
    let closed = false;

    const onNotification = (raw: unknown) => {
      const parsed = Notification.safeParse(raw);
      if (!parsed.success) return;
      const n = parsed.data;
      for (const queryKey of invalidationsFor(n)) void queryClient.invalidateQueries({ queryKey });
      const link = n.link;
      toast(n.title, {
        description: n.body ?? undefined,
        action: link ? { label: 'Xem', onClick: () => navigate(link) } : undefined,
      });
    };
    const onReady = () => {
      retried = false;
      void queryClient.invalidateQueries({ queryKey: qk.notifications.all });
    };
    const onAuthError = async () => {
      if (retried || closed) return;
      retried = true;
      try {
        useAuthStore.getState().setSession(await refreshSession());
        if (!closed) socket.connect();
      } catch {
        // refresh thất bại: interceptor/axios xử lý đăng xuất nếu 401; ở đây chỉ thôi kết nối lại
      }
    };

    socket.on('notification', onNotification);
    socket.on('ready', onReady);
    socket.on('error', onAuthError);
    socket.on('connect_error', onAuthError);
    socket.connect();
    return () => {
      closed = true;
      socket.off('notification', onNotification);
      socket.off('ready', onReady);
      socket.off('error', onAuthError);
      socket.off('connect_error', onAuthError);
      socket.disconnect();
    };
  }, [status, userId, socketFactory, navigate, queryClient]);

  return <>{children}</>;
}
