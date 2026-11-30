import axios from 'axios';

const DEFAULT_MSG = 'Có lỗi xảy ra, vui lòng thử lại';

type ErrorData = { message?: unknown; details?: unknown; error?: unknown };

const dataOf = (e: unknown): ErrorData | null => {
  if (!axios.isAxiosError(e) || !e.response) return null;
  const d = e.response.data;
  return d && typeof d === 'object' ? (d as ErrorData) : null;
};

/** Lỗi đến từ API (có response), tùy chọn kiểm tra đúng mã HTTP. */
export function isApiError(e: unknown, status?: number): boolean {
  if (!axios.isAxiosError(e) || !e.response) return false;
  return status === undefined || e.response.status === status;
}

/** Mã lỗi trong body (`error`), vd 'CONFLICT', 'CONCURRENT_REFRESH'. */
export function apiErrorCode(e: unknown): string | null {
  const code = dataOf(e)?.error;
  return typeof code === 'string' ? code : null;
}

export const NETWORK_MESSAGES = {
  offline: 'Bạn đang mất kết nối mạng — kiểm tra Wi-Fi/4G rồi thử lại',
  timeout: 'Máy chủ phản hồi quá lâu, vui lòng thử lại',
  unreachable: 'Không kết nối được máy chủ, vui lòng thử lại sau ít phút',
  serverDown: 'Máy chủ đang bận hoặc bảo trì, vui lòng thử lại sau ít phút',
} as const;

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/**
 * Câu thông báo để hiện cho người dùng — ưu tiên `message` tiếng Việt do API trả về. Khi không có
 * (mất mạng, quá thời gian chờ, cổng vào trả trang lỗi HTML 502/503/504) thì nói rõ nguyên nhân.
 */
export function getErrorMessage(e: unknown, fallback?: string): string {
  if (axios.isAxiosError(e) && !e.response) {
    if (e.code === 'ECONNABORTED' || e.code === 'ETIMEDOUT') return NETWORK_MESSAGES.timeout;
    if (isOffline()) return NETWORK_MESSAGES.offline;
    return NETWORK_MESSAGES.unreachable;
  }
  const msg = dataOf(e)?.message;
  if (typeof msg === 'string' && msg.trim()) return msg;
  if (fallback) return fallback; // nơi gọi có câu riêng cho ngữ cảnh của mình
  const status = apiStatus(e);
  if (status !== null && status >= 500) return NETWORK_MESSAGES.serverDown;
  return DEFAULT_MSG;
}

/** Danh sách lỗi chi tiết của validation (`details`). */
export function getFieldErrors(e: unknown): string[] {
  const d = dataOf(e)?.details;
  return Array.isArray(d) ? d.filter((x): x is string => typeof x === 'string') : [];
}

/** Mã HTTP của lỗi API, null nếu không phải lỗi có response. */
export function apiStatus(e: unknown): number | null {
  return axios.isAxiosError(e) && e.response ? e.response.status : null;
}

/** Lỗi do quá thời gian chờ (axios timeout). */
export function isTimeout(e: unknown): boolean {
  return axios.isAxiosError(e) && !e.response && (e.code === 'ECONNABORTED' || e.code === 'ETIMEDOUT');
}
