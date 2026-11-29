import { useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { toast } from 'sonner';
import { refreshSession } from '@/api/client';
import { apiStatus } from '@/api/errors';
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
 * - token hết hạn (server gửi 'error' hoặc chủ động ngắt) → làm mới phiên 1 lần rồi kết nối lại;
 *   làm mới lỗi mạng thì lần sau thử lại, bị 401/403 thì dừng; lỗi mạng của socket để socket.io tự xử lý;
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
    /** Token không còn hợp lệ → làm mới phiên 1 lần rồi kết nối lại. */
    const reauth = async () => {
      if (retried || closed) return;
      retried = true;
      try {
        useAuthStore.getState().setSession(await refreshSession());
        if (!closed) socket.connect();
      } catch (e) {
        // 401/403 = phiên đã kết thúc (đăng xuất nơi khác, bị khóa) → dừng hẳn.
        // Lỗi mạng / máy chủ tạm lỗi → cho phép thử lại ở lần báo lỗi sau, không kẹt vĩnh viễn.
        const status = apiStatus(e);
        if (status !== 401 && status !== 403) retried = false;
      }
    };
    const onAuthError = () => void reauth();
    // Server chủ động ngắt (token hết hạn, phiên bị thu hồi) thì socket.io KHÔNG tự kết nối lại → mình tự xử lý.
    // Lỗi mạng (connect_error, 'transport close'…) để socket.io tự kết nối lại, không đụng tới phiên.
    const onDisconnect = (reason: string) => {
      if (reason === 'io server disconnect') void reauth();
    };

    socket.on('notification', onNotification);
    socket.on('ready', onReady);
    socket.on('error', onAuthError);
    socket.on('disconnect', onDisconnect);
    socket.connect();
    return () => {
      closed = true;
      socket.off('notification', onNotification);
      socket.off('ready', onReady);
      socket.off('error', onAuthError);
      socket.off('disconnect', onDisconnect);
      socket.disconnect();
    };
  }, [status, userId, socketFactory, navigate, queryClient]);

  return <>{children}</>;
}
