import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { server } from '../../test/msw/server';
import { candidateUser } from '../../test/fixtures';
import { useAuthStore } from '@/stores/auth-store';
import { api, refreshSession, REQUEST_TIMEOUT_MS, restoreSession, UPLOAD_TIMEOUT_MS } from './client';

const session = (token: string) => ({ accessToken: token, user: candidateUser });

describe('axios client — tự gắn token và tự làm mới phiên', () => {
  beforeEach(() => useAuthStore.getState().clear());

  it('gắn Authorization khi store có token, không gắn khi chưa đăng nhập', async () => {
    const seen: (string | null)[] = [];
    server.use(http.get('/api/v1/ping', ({ request }) => (seen.push(request.headers.get('authorization')), HttpResponse.json({}))));
    await api.get('/ping');
    useAuthStore.getState().setSession(session('abc'));
    await api.get('/ping');
    expect(seen).toEqual([null, 'Bearer abc']);
  });

  it('401 → gọi refresh ĐÚNG 1 lần cho 3 request song song, rồi phát lại cả 3 với token mới', async () => {
    useAuthStore.getState().setSession(session('old'));
    let refreshCalls = 0;
    server.use(
      http.post('/api/v1/auth/refresh', () => (refreshCalls++, HttpResponse.json(session('new')))),
      http.get('/api/v1/me/:n', ({ request, params }) =>
        request.headers.get('authorization') === 'Bearer new'
          ? HttpResponse.json({ n: params.n })
          : HttpResponse.json({ statusCode: 401, error: 'UNAUTHORIZED', message: 'Hết hạn' }, { status: 401 }),
      ),
    );
    const res = await Promise.all([api.get('/me/1'), api.get('/me/2'), api.get('/me/3')]);
    expect(res.map((r) => r.data.n)).toEqual(['1', '2', '3']);
    expect(refreshCalls).toBe(1);
    expect(useAuthStore.getState().accessToken).toBe('new');
  });

  it('refreshSession gọi song song 3 lần → chỉ 1 request /auth/refresh, cả 3 nhận cùng kết quả', async () => {
    let calls = 0;
    server.use(http.post('/api/v1/auth/refresh', () => (calls++, HttpResponse.json(session('one')))));
    const results = await Promise.all([refreshSession(), refreshSession(), refreshSession()]);
    expect(calls).toBe(1);
    expect(results.map((r) => r.accessToken)).toEqual(['one', 'one', 'one']);
    // xong rồi thì lần sau gọi lại là request mới (không dính kết quả cũ)
    await refreshSession();
    expect(calls).toBe(2);
  });

  it('refresh thất bại (401) → xóa phiên (guest) và request gốc bị từ chối với 401', async () => {
    useAuthStore.getState().setSession(session('old'));
    server.use(
      http.post('/api/v1/auth/refresh', () => HttpResponse.json({ statusCode: 401, error: 'UNAUTHORIZED', message: 'x' }, { status: 401 })),
      http.get('/api/v1/private', () => HttpResponse.json({ statusCode: 401, error: 'UNAUTHORIZED', message: 'x' }, { status: 401 })),
    );
    await expect(api.get('/private')).rejects.toMatchObject({ response: { status: 401 } });
    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', accessToken: null, user: null });
  });

  it('máy chủ tạm lỗi (503) khi làm mới phiên → KHÔNG đăng xuất (giữ trang + nội dung đang soạn), request báo lỗi', async () => {
    useAuthStore.getState().setSession(session('old'));
    server.use(
      http.post('/api/v1/auth/refresh', () => HttpResponse.json({ statusCode: 503, error: 'SERVICE_UNAVAILABLE', message: 'Bảo trì' }, { status: 503 })),
      http.get('/api/v1/private', () => HttpResponse.json({ statusCode: 401, error: 'UNAUTHORIZED', message: 'x' }, { status: 401 })),
    );
    await expect(api.get('/private')).rejects.toBeTruthy();
    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', accessToken: 'old' });
  });

  it('401 từ /auth/login KHÔNG kích hoạt refresh (sai mật khẩu không phải hết phiên)', async () => {
    let refreshCalls = 0;
    server.use(
      http.post('/api/v1/auth/refresh', () => (refreshCalls++, HttpResponse.json(session('x')))),
      http.post('/api/v1/auth/login', () => HttpResponse.json({ statusCode: 401, error: 'UNAUTHORIZED', message: 'Sai' }, { status: 401 })),
    );
    await expect(api.post('/auth/login', {})).rejects.toBeTruthy();
    expect(refreshCalls).toBe(0);
  });

  it('đã phát lại mà vẫn 401 → không lặp vô hạn (refresh tổng cộng 1 lần)', async () => {
    useAuthStore.getState().setSession(session('old'));
    let refreshCalls = 0;
    server.use(
      http.post('/api/v1/auth/refresh', () => (refreshCalls++, HttpResponse.json(session('new')))),
      http.get('/api/v1/always401', () => HttpResponse.json({ statusCode: 401, error: 'UNAUTHORIZED', message: 'x' }, { status: 401 })),
    );
    await expect(api.get('/always401')).rejects.toMatchObject({ response: { status: 401 } });
    expect(refreshCalls).toBe(1);
  });

  it('thời gian chờ: request thường 20 giây, upload (FormData) 120 giây, nơi gọi tự đặt thì giữ nguyên', async () => {
    const timeoutOf = async (data?: unknown, timeout?: number) => {
      let seen = 0;
      await api.post('/x', data, {
        ...(timeout ? { timeout } : {}),
        adapter: async (cfg) => ((seen = cfg.timeout ?? 0), { data: {}, status: 200, statusText: 'OK', headers: {}, config: cfg }),
      });
      return seen;
    };
    expect(await timeoutOf({ a: 1 })).toBe(REQUEST_TIMEOUT_MS);
    expect(await timeoutOf(new FormData())).toBe(UPLOAD_TIMEOUT_MS);
    expect(await timeoutOf(new FormData(), 5000)).toBe(5000);
  });

  it('restoreSession: khách → null (không lỗi); có phiên → trả phiên', async () => {
    server.use(http.post('/api/v1/auth/session', () => HttpResponse.json({ accessToken: null, user: null })));
    expect(await restoreSession()).toBeNull();
    server.use(http.post('/api/v1/auth/session', () => HttpResponse.json(session('s1'))));
    expect(await restoreSession()).toEqual(session('s1'));
  });
});
