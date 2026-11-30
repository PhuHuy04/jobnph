import { setErrorReporter } from './error-reporter.js';

/** Header được giữ lại khi gửi lỗi đi; mọi header khác (Authorization, Cookie...) bị bỏ. */
const SAFE_HEADERS = new Set(['user-agent', 'content-type', 'referer']);

type SentryLikeEvent = {
  request?: {
    headers?: Record<string, string>;
    cookies?: unknown;
    data?: unknown;
    query_string?: unknown;
  };
  user?: Record<string, unknown>;
};

/**
 * Bỏ dữ liệu cá nhân trước khi gửi lỗi ra ngoài: body (có thể chứa mật khẩu, CV), cookie (refresh
 * token), header đăng nhập, query string (có thể chứa token đặt lại mật khẩu) và thông tin user/IP.
 */
export function scrubEvent<T extends SentryLikeEvent>(event: T): T {
  const req = event.request;
  if (req) {
    delete req.cookies;
    delete req.data;
    delete req.query_string;
    if (req.headers) {
      req.headers = Object.fromEntries(
        Object.entries(req.headers).filter(([k]) => SAFE_HEADERS.has(k.toLowerCase())),
      );
    }
  }
  if (event.user) event.user = event.user.id === undefined ? {} : { id: event.user.id };
  return event;
}

type Env = Record<string, string | undefined>;

/**
 * Bật Sentry khi có SENTRY_DSN. Không có DSN (máy dev, CI, test) → không nạp thư viện, không gửi gì.
 * Dữ liệu cá nhân bị gỡ trong scrubEvent (beforeSend). Chỉ bắt lỗi (tracesSampleRate 0): không đo hiệu năng để tiết kiệm CPU/RAM của VM và hạn mức miễn phí.
 */
export async function initErrorTracking(env: Env = process.env): Promise<boolean> {
  const dsn = env.SENTRY_DSN?.trim();
  if (!dsn) return false;
  const Sentry = await import('@sentry/node');
  Sentry.init({
    dsn,
    environment: env.SENTRY_ENVIRONMENT?.trim() || env.NODE_ENV || 'production',
    release: env.APP_VERSION ? `jobnph-api@${env.APP_VERSION}` : undefined,
    tracesSampleRate: 0,
    beforeSend: (event) => scrubEvent(event),
  });
  setErrorReporter((error, context) => {
    Sentry.captureException(error, context ? { tags: context } : undefined);
  });
  return true;
}
