import { useEffect, type ReactNode } from 'react';
import { restoreSession } from '@/api/client';
import { FullPageSpinner } from '@/components/ui/states';
import { useAuthStore } from '@/stores/auth-store';

/**
 * Mở/tải lại trang → access token trong bộ nhớ đã mất. Hỏi server bằng cookie refresh (httpOnly)
 * để lấy lại phiên (POST /auth/session: khách → null, không phải lỗi). Một promise dùng chung cho mọi
 * lần mount → StrictMode chạy effect 2 lần vẫn chỉ 1 request.
 */
let restoring: Promise<void> | null = null;
function restoreOnce(): Promise<void> {
  restoring ??= restoreSession()
    .then((s) => (s ? useAuthStore.getState().setSession(s) : useAuthStore.getState().clear()))
    .catch(() => useAuthStore.getState().clear())
    .finally(() => {
      restoring = null;
    });
  return restoring;
}

export function AuthBootstrap({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    if (useAuthStore.getState().status !== 'unknown') return;
    void restoreOnce();
  }, []);

  if (status === 'unknown') return <FullPageSpinner />;
  return <>{children}</>;
}
