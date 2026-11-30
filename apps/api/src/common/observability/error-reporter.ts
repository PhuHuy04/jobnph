/**
 * Điểm báo lỗi duy nhất của API. Mặc định không làm gì; khi có SENTRY_DSN thì instrument.ts gắn
 * Sentry vào đây. Code nghiệp vụ chỉ gọi reportError(), không phụ thuộc trực tiếp vào Sentry.
 */
export type ErrorContext = Record<string, string | number | boolean | undefined>;
type Reporter = (error: unknown, context?: ErrorContext) => void;

let reporter: Reporter | null = null;

export function setErrorReporter(next: Reporter | null): void {
  reporter = next;
}

export function reportError(error: unknown, context?: ErrorContext): void {
  try {
    reporter?.(error, context);
  } catch {
    // Báo lỗi hỏng thì bỏ qua: không bao giờ được làm request của người dùng lỗi theo.
  }
}
