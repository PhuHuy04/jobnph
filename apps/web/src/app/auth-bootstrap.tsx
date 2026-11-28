import { useEffect, type ReactNode } from 'react';
import { refreshSession } from '@/api/client';
import { FullPageSpinner } from '@/components/ui/states';
import { useAuthStore } from '@/stores/auth-store';

/**
 * Mở/tải lại trang → access token trong bộ nhớ đã mất. Hỏi server bằng cookie refresh (httpOnly)
 * để lấy lại phiên. refreshSession() là single-flight nên StrictMode gọi effect 2 lần vẫn chỉ 1 request.
 */
export function AuthBootstrap({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    if (useAuthStore.getState().status !== 'unknown') return;
    refreshSession()
      .then((s) => useAuthStore.getState().setSession(s))
      .catch(() => useAuthStore.getState().clear());
  }, []);

  if (status === 'unknown') return <FullPageSpinner />;
  return <>{children}</>;
}
