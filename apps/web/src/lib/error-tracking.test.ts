import { afterEach, describe, expect, it } from 'vitest';
import { initErrorTracking, reportError, setErrorReporterForTest } from './error-tracking';
import { runtimeConfig } from './runtime-config';

describe('error-tracking', () => {
  afterEach(() => {
    setErrorReporterForTest(null);
    delete window.__JOBNPH_CONFIG__;
  });

  it('không có DSN → tắt', async () => {
    expect(await initErrorTracking({})).toBe(false);
    expect(await initErrorTracking({ sentryDsn: '  ' })).toBe(false);
  });

  it('reportError chuyển tiếp lỗi và nuốt lỗi của reporter', () => {
    const seen: unknown[] = [];
    setErrorReporterForTest((e) => seen.push(e));
    const err = new Error('x');
    reportError(err);
    expect(seen).toEqual([err]);
    setErrorReporterForTest(() => {
      throw new Error('down');
    });
    expect(() => reportError(err)).not.toThrow();
  });

  it('runtimeConfig đọc window.__JOBNPH_CONFIG__, thiếu thì trả {}', () => {
    expect(runtimeConfig()).toEqual({});
    window.__JOBNPH_CONFIG__ = { sentryDsn: 'https://k@o1.ingest.sentry.io/1', version: 'abc' };
    expect(runtimeConfig().version).toBe('abc');
  });
});
