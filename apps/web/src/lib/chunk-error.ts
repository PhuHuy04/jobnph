/**
 * Lỗi tải một phần mã của trang (lazy chunk / CSS) — thường do:
 *   - tab mở từ trước một lần deploy, file cũ đã đổi tên (mã băm mới);
 *   - mất mạng khi chuyển sang một trang chưa từng mở.
 */
export function isChunkLoadError(error: unknown): boolean {
  const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|ChunkLoadError/i.test(msg);
}

const KEY = 'jobnph:chunk-reload-at';
const WINDOW_MS = 60_000;

/**
 * Tải lại trang để lấy phiên bản mới nhất — tối đa 1 lần mỗi phút (tránh vòng lặp tải lại nếu lỗi
 * không phải do phiên bản cũ). Trả về true nếu đã tải lại.
 */
export function reloadForNewVersion(now = Date.now(), reload = () => window.location.reload()): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (now - last < WINDOW_MS) return false;
    sessionStorage.setItem(KEY, String(now));
  } catch {
    return false; // không có sessionStorage (chế độ riêng tư chặn) → không tự tải lại, để người dùng bấm
  }
  reload();
  return true;
}
