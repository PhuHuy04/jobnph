import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect } from 'vitest';
import { server } from './msw/server';
import { useAuthStore } from '@/stores/auth-store';

// Đăng ký matcher DOM (toBeInTheDocument, toHaveAttribute…) vào đúng bản vitest của apps/web.
// (Không dùng '@testing-library/jest-dom/vitest' vì nó tìm 'vitest' ở thư mục gốc = bản của apps/api.)
expect.extend(matchers);

// Request nào chưa khai báo handler → test đỏ (không âm thầm gọi mạng thật)
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  // store đăng nhập là biến toàn cục → trả về trạng thái ban đầu để test không ảnh hưởng nhau
  useAuthStore.setState({ status: 'unknown', accessToken: null, user: null, leaveTo: null });
});
afterAll(() => server.close());

// jsdom chưa có Pointer Capture (sonner dùng khi bấm nút trong toast, @dnd-kit dùng khi kéo thả).
if (typeof Element !== 'undefined' && !Element.prototype.setPointerCapture) {
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  Element.prototype.hasPointerCapture = () => false;
}

// jsdom chưa có ResizeObserver (ResponsiveContainer của Recharts cần).
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}
