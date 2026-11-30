import { ArgumentsHost, BadRequestException, Logger } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter.js';
import { setErrorReporter } from '../observability/error-reporter.js';

function hostFor(path = '/api/v1/jobs') {
  const res = { statusCode: 0, body: undefined as unknown };
  const response = {
    status(code: number) {
      res.statusCode = code;
      return this;
    },
    json(body: unknown) {
      res.body = body;
      return this;
    },
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ method: 'GET', path, route: { path: '/api/v1/jobs/:id' } }),
    }),
  } as unknown as ArgumentsHost;
  return { host, res };
}

describe('AllExceptionsFilter — báo lỗi', () => {
  const reported: unknown[][] = [];
  beforeEach(() => {
    reported.length = 0;
    setErrorReporter((e, ctx) => reported.push([e, ctx]));
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    setErrorReporter(null);
    vi.restoreAllMocks();
  });

  it('lỗi không lường trước → 500 tiếng Việt + báo kèm method/route (không kèm id thật)', () => {
    const { host, res } = hostFor('/api/v1/jobs/123');
    const err = new Error('db exploded');
    new AllExceptionsFilter().catch(err, host);
    expect(res.statusCode).toBe(500);
    expect(res.body).toMatchObject({ message: 'Lỗi hệ thống' });
    expect(reported).toEqual([[err, { method: 'GET', route: '/api/v1/jobs/:id' }]]);
  });

  it('lỗi 4xx (người dùng gửi sai) → không báo', () => {
    const { host, res } = hostFor();
    new AllExceptionsFilter().catch(new BadRequestException('Thiếu tiêu đề'), host);
    expect(res.statusCode).toBe(400);
    expect(reported).toHaveLength(0);
  });
});
