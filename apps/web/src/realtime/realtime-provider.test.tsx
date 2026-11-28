import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Toaster } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { candidateUser } from '../../test/fixtures';
import { server } from '../../test/msw/server';
import { makeQueryClient } from '../../test/render';
import { useAuthStore } from '@/stores/auth-store';
import { RealtimeProvider } from './realtime-provider';
import type { RealtimeSocket } from './socket';

/** Socket giả: ghi lại listener, cho test tự "phát" sự kiện từ server. */
class FakeSocket implements RealtimeSocket {
  connected = false;
  connectCalls = 0;
  tokens: (string | null)[] = [];
  private handlers = new Map<string, Set<(...a: unknown[]) => void>>();
  private readonly getToken: () => string | null;
  constructor(getToken: () => string | null) {
    this.getToken = getToken;
  }
  on(ev: string, fn: (...a: unknown[]) => void) {
    if (!this.handlers.has(ev)) this.handlers.set(ev, new Set());
    this.handlers.get(ev)!.add(fn);
    return this;
  }
  off(ev: string, fn: (...a: unknown[]) => void) {
    this.handlers.get(ev)?.delete(fn);
    return this;
  }
  connect() {
    this.connectCalls += 1;
    this.tokens.push(this.getToken());
    this.connected = true;
    return this;
  }
  disconnect() {
    this.connected = false;
    return this;
  }
  fire(ev: string, ...args: unknown[]) {
    this.handlers.get(ev)?.forEach((fn) => fn(...args));
  }
}

const notif = { id: 9, userId: 2, type: 'APPLICATION_STATUS', title: 'Nhà tuyển dụng đã xem hồ sơ của bạn', body: 'Vị trí "Kế toán"', link: '/ung-vien/viec-da-ung-tuyen/55', data: { applicationId: 55 }, readAt: null, createdAt: '2026-11-29T00:00:00.000Z' };

function setup() {
  const sockets: FakeSocket[] = [];
  const navigate = vi.fn();
  const queryClient = makeQueryClient();
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  render(
    <QueryClientProvider client={queryClient}>
      <RealtimeProvider
        navigate={navigate}
        socketFactory={(getToken) => {
          const s = new FakeSocket(getToken);
          sockets.push(s);
          return s;
        }}
      >
        <div>app</div>
      </RealtimeProvider>
      <Toaster />
    </QueryClientProvider>,
  );
  return { sockets, navigate, invalidate };
}

describe('RealtimeProvider', () => {
  beforeEach(() => useAuthStore.getState().clear());

  it('khách → không kết nối; đăng nhập → kết nối với token hiện tại; đăng xuất → ngắt', async () => {
    const { sockets } = setup();
    expect(sockets).toHaveLength(0);
    act(() => useAuthStore.getState().setSession({ accessToken: 'tok-1', user: candidateUser }));
    await waitFor(() => expect(sockets[0]?.connected).toBe(true));
    expect(sockets[0].tokens).toEqual(['tok-1']);
    act(() => useAuthStore.getState().clear());
    expect(sockets[0].connected).toBe(false);
  });

  it('nhận "notification" → invalidate đúng khóa + toast có tiêu đề; bấm "Xem" → điều hướng tới link', async () => {
    useAuthStore.getState().setSession({ accessToken: 'tok-1', user: candidateUser });
    const { sockets, invalidate, navigate } = setup();
    await waitFor(() => expect(sockets[0]?.connected).toBe(true));
    act(() => sockets[0].fire('notification', notif));
    expect(await screen.findByText('Nhà tuyển dụng đã xem hồ sơ của bạn')).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me', 'application', 55] });
    await userEvent.click(screen.getByRole('button', { name: 'Xem' }));
    expect(navigate).toHaveBeenCalledWith('/ung-vien/viec-da-ung-tuyen/55');
  });

  it('kết nối lại xong ("ready") → làm mới số thông báo (có thể lỡ khi mất mạng)', async () => {
    useAuthStore.getState().setSession({ accessToken: 'tok-1', user: candidateUser });
    const { sockets, invalidate } = setup();
    await waitFor(() => expect(sockets[0]?.connected).toBe(true));
    act(() => sockets[0].fire('ready'));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] });
  });

  it('token hết hạn ("error") → làm mới phiên 1 lần rồi kết nối lại bằng token mới; lỗi lần 2 → không lặp', async () => {
    let refreshes = 0;
    server.use(
      http.post('/api/v1/auth/refresh', () => {
        refreshes += 1;
        return HttpResponse.json({ accessToken: `tok-new-${refreshes}`, user: candidateUser });
      }),
    );
    useAuthStore.getState().setSession({ accessToken: 'tok-old', user: candidateUser });
    const { sockets } = setup();
    await waitFor(() => expect(sockets[0]?.connected).toBe(true));
    act(() => {
      sockets[0].connected = false;
      sockets[0].fire('error', { message: 'Phiên đăng nhập không hợp lệ' });
    });
    await waitFor(() => expect(sockets[0].connectCalls).toBe(2));
    expect(sockets[0].tokens).toEqual(['tok-old', 'tok-new-1']);
    act(() => sockets[0].fire('connect_error', new Error('x')));
    await new Promise((r) => setTimeout(r, 50));
    expect(refreshes).toBe(1);
    expect(sockets[0].connectCalls).toBe(2);
  });

  it('[review #2] connect_error (lỗi mạng) → KHÔNG gọi làm mới phiên (để socket.io tự kết nối lại)', async () => {
    let refreshes = 0;
    server.use(http.post('/api/v1/auth/refresh', () => ((refreshes += 1), HttpResponse.json({ accessToken: 'x', user: candidateUser }))));
    useAuthStore.getState().setSession({ accessToken: 'tok', user: candidateUser });
    const { sockets } = setup();
    await waitFor(() => expect(sockets[0]?.connected).toBe(true));
    act(() => sockets[0].fire('connect_error', new Error('xhr poll error')));
    await new Promise((r) => setTimeout(r, 50));
    expect(refreshes).toBe(0);
  });

  it('[review #2] làm mới phiên lỗi MẠNG → lần sau server báo token hỏng vẫn thử lại (không kẹt vĩnh viễn)', async () => {
    let calls = 0;
    server.use(
      http.post('/api/v1/auth/refresh', () => {
        calls += 1;
        return calls === 1 ? HttpResponse.error() : HttpResponse.json({ accessToken: 'tok-new', user: candidateUser });
      }),
    );
    useAuthStore.getState().setSession({ accessToken: 'tok-old', user: candidateUser });
    const { sockets } = setup();
    await waitFor(() => expect(sockets[0]?.connected).toBe(true));
    act(() => sockets[0].fire('error', { message: 'Phiên đăng nhập không hợp lệ' }));
    await waitFor(() => expect(calls).toBe(1));
    await new Promise((r) => setTimeout(r, 20));
    act(() => sockets[0].fire('error', { message: 'Phiên đăng nhập không hợp lệ' }));
    await waitFor(() => expect(sockets[0].tokens).toEqual(['tok-old', 'tok-new']));
  });

  it('[review #2] server chủ động ngắt (token hết hạn) khi vẫn đăng nhập → làm mới phiên rồi kết nối lại', async () => {
    server.use(http.post('/api/v1/auth/refresh', () => HttpResponse.json({ accessToken: 'tok-2', user: candidateUser })));
    useAuthStore.getState().setSession({ accessToken: 'tok-1', user: candidateUser });
    const { sockets } = setup();
    await waitFor(() => expect(sockets[0]?.connected).toBe(true));
    act(() => {
      sockets[0].connected = false;
      sockets[0].fire('disconnect', 'io server disconnect');
    });
    await waitFor(() => expect(sockets[0].tokens).toEqual(['tok-1', 'tok-2']));
  });

  it('[review #2] làm mới phiên bị 401 (đã đăng xuất ở nơi khác) → dừng, không kết nối lại', async () => {
    let calls = 0;
    server.use(http.post('/api/v1/auth/refresh', () => ((calls += 1), HttpResponse.json({ statusCode: 401, error: 'UNAUTHORIZED', message: 'x' }, { status: 401 }))));
    useAuthStore.getState().setSession({ accessToken: 'tok-1', user: candidateUser });
    const { sockets } = setup();
    await waitFor(() => expect(sockets[0]?.connected).toBe(true));
    act(() => sockets[0].fire('disconnect', 'io server disconnect'));
    await waitFor(() => expect(calls).toBe(1));
    act(() => sockets[0].fire('disconnect', 'io server disconnect'));
    await new Promise((r) => setTimeout(r, 50));
    expect(calls).toBe(1);
    expect(sockets[0].connectCalls).toBe(1);
  });
});
