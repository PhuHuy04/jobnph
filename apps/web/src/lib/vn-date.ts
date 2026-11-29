/**
 * Ngày theo giờ Việt Nam — giống `vnToday()` của backend.
 * Vì sao cần: máy người dùng có thể để múi giờ khác; luật "hạn nộp từ ngày mai" phải tính theo giờ VN
 * như server, nếu không FE cho qua mà BE từ chối (hoặc ngược lại) vào khoảng nửa đêm.
 */
const ymdFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 'yyyy-MM-dd' của hôm nay theo giờ VN. */
export function vnToday(now: Date = new Date()): string {
  return ymdFormatter.format(now);
}

const toUtc = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/** Cộng n ngày vào 'yyyy-MM-dd' (tính trên lịch, không lệch múi giờ). */
export function addDays(ymd: string, n: number): string {
  return new Date(toUtc(ymd) + n * 86_400_000).toISOString().slice(0, 10);
}

/** Số ngày từ a đến b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

// ── Giờ phỏng vấn ────────────────────────────────────────────────────────────
// Việt Nam cố định UTC+7 (không có giờ mùa hè) → đổi bằng phép cộng/trừ, không phụ thuộc múi giờ máy người dùng.
const VN_OFFSET_MS = 7 * 3_600_000;
const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** Giá trị ô `datetime-local` ('YYYY-MM-DDTHH:mm'), HIỂU LÀ GIỜ VN → ISO UTC. Sai định dạng → null. */
export function vnLocalToIso(value: string): string | null {
  const m = LOCAL_RE.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const utc = Date.UTC(y, mo - 1, d, h, mi) - VN_OFFSET_MS;
  return Number.isNaN(utc) ? null : new Date(utc).toISOString();
}

/** ISO → 'YYYY-MM-DDTHH:mm' giờ VN (điền sẵn ô datetime-local khi dời lịch). */
export function isoToVnLocal(iso: string): string {
  return new Date(new Date(iso).getTime() + VN_OFFSET_MS).toISOString().slice(0, 16);
}

/** Ngày (giờ VN) của một thời điểm ISO — dùng để nhóm lịch theo ngày. */
export function vnYmdOf(iso: string): string {
  return isoToVnLocal(iso).slice(0, 10);
}

/** 'HH:mm' giờ VN. */
export function formatVnTime(iso: string): string {
  return isoToVnLocal(iso).slice(11, 16);
}

/** 'HH:mm, dd/MM/yyyy' giờ VN. */
export function formatVnDateTime(iso: string): string {
  const l = isoToVnLocal(iso);
  return `${l.slice(11, 16)}, ${l.slice(8, 10)}/${l.slice(5, 7)}/${l.slice(0, 4)}`;
}
