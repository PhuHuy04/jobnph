export const VN_TZ = 'Asia/Ho_Chi_Minh';
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: VN_TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/**
 * Ngày hôm nay theo giờ Việt Nam, dạng 'YYYY-MM-DD'.
 * Server production chạy giờ UTC → 00:30 sáng ở VN vẫn là "hôm qua" theo UTC.
 * Mọi so sánh hạn nộp phải dùng hàm này.
 */
export function vnToday(now: Date = new Date()): string {
  return fmt.format(now);
}

/** Cộng/trừ n ngày cho chuỗi ngày 'YYYY-MM-DD'. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const dtFmt = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VN_TZ, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', hour12: false,
});

/** "09:00, 01/12/2026" theo giờ Việt Nam (dùng trong nội dung thông báo/email). */
export function formatVnDateTime(d: Date): string {
  const p = Object.fromEntries(dtFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.hour}:${p.minute}, ${p.day}/${p.month}/${p.year}`;
}
