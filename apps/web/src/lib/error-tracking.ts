import { runtimeConfig, type RuntimeConfig } from './runtime-config';

type Context = Record<string, string | number | boolean | undefined>;
type Reporter = (error: unknown, context?: Context) => void;

let reporter: Reporter | null = null;

/**
 * Bật theo dõi lỗi (Sentry) khi Nginx cấp DSN. Thư viện được tải lười ở một file JS riêng:
 * không có DSN (máy dev, CI) thì người dùng không phải tải thêm byte nào.
 * Chỉ bắt lỗi, không đo hiệu năng, không quay lại phiên làm việc, không gửi dữ liệu cá nhân.
 */
export async function initErrorTracking(cfg: RuntimeConfig = runtimeConfig()): Promise<boolean> {
  const dsn = cfg.sentryDsn?.trim();
  if (!dsn) return false;
  const Sentry = await import('@sentry/react');
  Sentry.init({
    dsn,
    environment: cfg.environment || 'production',
    release: cfg.version ? `jobnph-web@${cfg.version}` : undefined,
    tracesSampleRate: 0,
    // Lỗi do tiện ích trình duyệt / mạng chập chờn: không phải bug của JobNPH.
    ignoreErrors: ['ResizeObserver loop', 'Network Error', 'Failed to fetch', 'Load failed'],
    beforeSend(event) {
      if (event.request) {
        delete event.request.cookies;
        delete event.request.headers;
        // Bỏ query string: link đặt lại mật khẩu/xác thực email mang token trong URL.
        if (event.request.url) event.request.url = event.request.url.split('?')[0];
        delete event.request.query_string;
      }
      delete event.user;
      return event;
    },
  });
  reporter = (error, context) => Sentry.captureException(error, context ? { tags: context } : undefined);
  return true;
}

export function reportError(error: unknown, context?: Context): void {
  try {
    reporter?.(error, context);
  } catch {
    // Không để việc báo lỗi làm hỏng giao diện.
  }
}

/** Chỉ dùng trong test. */
export function setErrorReporterForTest(next: Reporter | null): void {
  reporter = next;
}
