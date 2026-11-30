import { initErrorTracking, scrubEvent } from './sentry.js';
import { reportError, setErrorReporter } from './error-reporter.js';

describe('scrubEvent', () => {
  it('bỏ body, cookie, query string và header nhạy cảm; giữ user-agent', () => {
    const event = scrubEvent({
      request: {
        headers: { Authorization: 'Bearer abc', cookie: 'refresh=xyz', 'User-Agent': 'Mozilla' },
        cookies: { refresh: 'xyz' },
        data: '{"password":"secret"}',
        query_string: 'token=reset-token',
      },
      user: { id: 7, email: 'a@b.vn', ip_address: '1.2.3.4' },
    });
    expect(event.request).toEqual({ headers: { 'User-Agent': 'Mozilla' } });
    expect(event.user).toEqual({ id: 7 });
  });

  it('user không có id → rỗng (không giữ email/IP)', () => {
    expect(scrubEvent({ user: { ip_address: '1.2.3.4' } }).user).toEqual({});
  });
});

describe('initErrorTracking', () => {
  it('không có SENTRY_DSN → tắt, không nạp Sentry', async () => {
    expect(await initErrorTracking({})).toBe(false);
    expect(await initErrorTracking({ SENTRY_DSN: '   ' })).toBe(false);
  });
});

describe('reportError', () => {
  afterEach(() => setErrorReporter(null));

  it('chuyển lỗi + ngữ cảnh cho reporter đã gắn', () => {
    const calls: unknown[][] = [];
    setErrorReporter((e, ctx) => calls.push([e, ctx]));
    const err = new Error('boom');
    reportError(err, { route: '/x' });
    expect(calls).toEqual([[err, { route: '/x' }]]);
  });

  it('reporter ném lỗi → nuốt lỗi, không làm hỏng request', () => {
    setErrorReporter(() => {
      throw new Error('sentry down');
    });
    expect(() => reportError(new Error('x'))).not.toThrow();
  });

  it('chưa gắn reporter → không làm gì', () => {
    expect(() => reportError(new Error('x'))).not.toThrow();
  });
});
