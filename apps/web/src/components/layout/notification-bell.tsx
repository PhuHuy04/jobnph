import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Link } from 'react-router';
import { getUnreadCount } from '@/api/endpoints/notifications';
import { qk } from '@/api/query-keys';
import { notificationsPathFor } from '@/app/home-path';
import { useAuthStore } from '@/stores/auth-store';

/**
 * Số chưa đọc: RealtimeProvider làm mới khi có thông báo qua Socket.IO.
 * Dự phòng nếu kết nối realtime đứt: tải lại khi quay về tab và mỗi 5 phút (rẻ, chỉ 1 câu COUNT).
 */
export function NotificationBell() {
  const user = useAuthStore((s) => s.user);
  const path = user ? notificationsPathFor(user.role) : null;
  const { data } = useQuery({
    queryKey: qk.notifications.unread,
    queryFn: getUnreadCount,
    enabled: !!path,
    refetchOnWindowFocus: true,
    refetchInterval: 5 * 60_000,
  });
  if (!path) return null;
  const count = data?.count ?? 0;
  return (
    <Link to={path} className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100" aria-label={count ? `Thông báo (${count} chưa đọc)` : 'Thông báo'}>
      <Bell className="size-5" aria-hidden="true" />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-500 px-1 text-[11px] font-bold text-white">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}
