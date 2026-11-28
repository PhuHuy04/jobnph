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

/** Câu thông báo để hiện cho người dùng — ưu tiên `message` tiếng Việt do API trả về. */
export function getErrorMessage(e: unknown, fallback = DEFAULT_MSG): string {
  if (axios.isAxiosError(e) && !e.response) return 'Không kết nối được máy chủ';
  const msg = dataOf(e)?.message;
  return typeof msg === 'string' && msg.trim() ? msg : fallback;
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
