import { CheckCircle2, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { cn } from '@/lib/cn';

export const BACK_ONLINE_MS = 3000;

/**
 * Thanh báo mất mạng, nổi ở cuối màn hình trên mọi trang (không đẩy nội dung, không che nút trên header).
 * - Mất mạng: báo ngay và nói rõ điều gì xảy ra với thao tác của người dùng.
 * - Có mạng lại: báo ngắn 3 giây; React Query tự tải lại dữ liệu đang xem (refetchOnReconnect).
 */
export function NetworkStatusBanner() {
  const online = useOnlineStatus();
  const [backOnline, setBackOnline] = useState(false);

  // "Có mạng lại" chỉ hiện sau một lần mất mạng thật (sự kiện online), không hiện lúc mở trang.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onOnline = () => {
      setBackOnline(true);
      clearTimeout(timer);
      timer = setTimeout(() => setBackOnline(false), BACK_ONLINE_MS);
    };
    const onOffline = () => {
      clearTimeout(timer);
      setBackOnline(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const show = !online || backOnline;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4">
      {show && (
        <p
          className={cn(
            'pointer-events-auto flex max-w-md items-start gap-2 rounded-xl px-4 py-3 text-sm shadow-lg',
            online ? 'bg-green-700 text-white' : 'bg-slate-900 text-white',
          )}
        >
          {online ? (
            <>
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Đã có mạng trở lại.
            </>
          ) : (
            <>
              <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Mất kết nối mạng.</strong> Bạn vẫn xem được nội dung đã tải; thao tác lưu/gửi sẽ báo lỗi cho tới khi có
                mạng lại.
              </span>
            </>
          )}
        </p>
      )}
    </div>
  );
}
