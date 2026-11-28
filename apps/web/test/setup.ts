import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect } from 'vitest';
import { server } from './msw/server';

// Đăng ký matcher DOM (toBeInTheDocument, toHaveAttribute…) vào đúng bản vitest của apps/web.
// (Không dùng '@testing-library/jest-dom/vitest' vì nó tìm 'vitest' ở thư mục gốc = bản của apps/api.)
expect.extend(matchers);

// Request nào chưa khai báo handler → test đỏ (không âm thầm gọi mạng thật)
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
