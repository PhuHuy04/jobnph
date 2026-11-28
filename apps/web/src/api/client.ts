import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/auth-store';
import { apiErrorCode, isApiError } from './errors';
import type { LoginResponse } from './schemas/auth';

const BASE_URL = '/api/v1';

/** Instance dùng cho mọi request của app: tự gắn token + tự làm mới phiên khi gặp 401. */
export const api = axios.create({ baseURL: BASE_URL, withCredentials: true });

/** Instance "trần" chỉ để gọi /auth/refresh — không có interceptor nên không thể tự gọi lại chính nó. */
const raw = axios.create({ baseURL: BASE_URL, withCredentials: true });

/** Các endpoint mà 401 nghĩa là "sai thông tin", không phải "hết phiên" → không làm mới. */
const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];
const isAuthPath = (url = '') => AUTH_PATHS.some((p) => url.startsWith(p));

const RETRY_DELAY_MS = 300;
const MAX_CONFLICT_RETRIES = 2;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function doRefresh(attempt = 0): Promise<LoginResponse> {
  try {
    const res = await raw.post<LoginResponse>('/auth/refresh');
    return res.data;
  } catch (e) {
    // 409: một request khác (tab khác / StrictMode) vừa làm mới xong → cookie đã là cookie mới, thử lại là được
    if (attempt < MAX_CONFLICT_RETRIES && isApiError(e, 409) && apiErrorCode(e) === 'CONCURRENT_REFRESH') {
      await sleep(RETRY_DELAY_MS);
      return doRefresh(attempt + 1);
    }
    throw e;
  }
}

let inflight: Promise<LoginResponse> | null = null;

/**
 * Làm mới phiên bằng cookie refresh. "Single-flight": nhiều nơi gọi cùng lúc chỉ tạo 1 request,
 * tất cả cùng chờ 1 kết quả (tránh xoay token nhiều lần → bị coi là dùng lại token).
 */
export function refreshSession(): Promise<LoginResponse> {
  inflight ??= doRefresh().finally(() => {
    inflight = null;
  });
  return inflight;
}

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetriableConfig | undefined;
  if (!config || error.response?.status !== 401 || config._retried || isAuthPath(config.url)) {
    throw error;
  }
  config._retried = true; // mỗi request chỉ được phát lại 1 lần → không lặp vô hạn
  try {
    useAuthStore.getState().setSession(await refreshSession());
  } catch {
    useAuthStore.getState().clear();
    throw error;
  }
  return api(config); // interceptor request sẽ gắn token mới
});
