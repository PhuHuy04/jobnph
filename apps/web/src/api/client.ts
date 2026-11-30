import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/auth-store';
import { apiStatus } from './errors';
import type { LoginResponse } from './schemas/auth';

const BASE_URL = '/api/v1';

/**
 * Thời gian chờ tối đa: quá hạn thì báo "Máy chủ phản hồi quá lâu" thay vì để nút quay mãi.
 * Upload file (FormData) được chờ lâu hơn vì mạng di động tải lên chậm.
 */
export const REQUEST_TIMEOUT_MS = 20_000;
export const UPLOAD_TIMEOUT_MS = 120_000;

/** Instance dùng cho mọi request của app: tự gắn token + tự làm mới phiên khi gặp 401. */
export const api = axios.create({ baseURL: BASE_URL, withCredentials: true, timeout: REQUEST_TIMEOUT_MS });

/** Instance "trần" chỉ để gọi /auth/refresh — không có interceptor nên không thể tự gọi lại chính nó. */
const raw = axios.create({ baseURL: BASE_URL, withCredentials: true, timeout: REQUEST_TIMEOUT_MS });

/** Các endpoint mà 401 nghĩa là "sai thông tin", không phải "hết phiên" → không làm mới. */
const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];
const isAuthPath = (url = '') => AUTH_PATHS.some((p) => url.startsWith(p));

/**
 * Gọi /auth/refresh bằng cookie httpOnly. Backend có "reuse interval" 20 giây: nếu 2 tab cùng làm mới
 * hoặc response trước bị mất (F5 liên tục), cookie cũ vẫn được cấp phiên mới → không bị đăng xuất oan.
 */
async function doRefresh(): Promise<LoginResponse> {
  const res = await raw.post<LoginResponse>('/auth/refresh');
  return res.data;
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

/**
 * Khôi phục phiên khi mở/tải lại trang (POST /auth/session). Khác refreshSession: "chưa đăng nhập" là
 * kết quả bình thường → trả null, không có lỗi 401 nào hiện trong Console của khách.
 * Lỗi mạng / máy chủ vẫn ném ra để nơi gọi quyết định.
 */
export async function restoreSession(): Promise<LoginResponse | null> {
  const res = await raw.post<LoginResponse | { accessToken: null; user: null }>('/auth/session');
  return res.data.accessToken && res.data.user ? (res.data as LoginResponse) : null;
}

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  // Upload: chỉ nới thời gian chờ khi nơi gọi không tự đặt.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData && config.timeout === REQUEST_TIMEOUT_MS) {
    config.timeout = UPLOAD_TIMEOUT_MS;
  }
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
  } catch (refreshError) {
    // Chỉ đăng xuất khi server KHẲNG ĐỊNH phiên hết (401/403). Lỗi mạng / 5xx tạm thời → giữ nguyên
    // trạng thái để người dùng không mất trang và nội dung đang soạn; request này báo lỗi, thử lại sau.
    const status = apiStatus(refreshError);
    if (status === 401 || status === 403) useAuthStore.getState().clear();
    throw error;
  }
  return api(config); // interceptor request sẽ gắn token mới
});
