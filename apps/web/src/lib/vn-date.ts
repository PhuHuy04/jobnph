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
