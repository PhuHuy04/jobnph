import { formatDistanceStrict } from 'date-fns';
import { vi } from 'date-fns/locale';
import { daysBetween, vnToday } from './vn-date';

const millions = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const vnd = new Intl.NumberFormat('vi-VN');
const dateVn = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });

const m = (n: number) => millions.format(n / 1_000_000);

/** Hiển thị lương kiểu trang tuyển dụng: "15 - 19 triệu", "Từ 15 triệu", "Thỏa thuận". */
export function formatSalary(j: { salaryMin: number | null; salaryMax: number | null; salaryNegotiable: boolean }): string {
  const { salaryMin: min, salaryMax: max } = j;
  if (j.salaryNegotiable || (min == null && max == null)) return 'Thỏa thuận';
  if (min != null && max != null) return min === max ? `${m(min)} triệu` : `${m(min)} - ${m(max)} triệu`;
  return min != null ? `Từ ${m(min)} triệu` : `Đến ${m(max!)} triệu`;
}

export function formatVnd(n: number): string {
  return `${vnd.format(n)} ₫`;
}

/** 'dd/MM/yyyy'. Nhận cả 'yyyy-MM-dd' (cột DATE) lẫn ISO datetime (đổi sang giờ VN). */
export function formatDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, mo, d] = value.split('-');
    return `${d}/${mo}/${y}`;
  }
  return dateVn.format(new Date(value));
}

/** "5 phút trước", "2 ngày trước". */
export function formatRelative(iso: string, now: Date = new Date()): string {
  return formatDistanceStrict(new Date(iso), now, { locale: vi, addSuffix: true });
}

/** Nhãn hạn nộp: "Còn 5 ngày" / "Hạn cuối hôm nay" / "Đã hết hạn". */
export function dueLabel(dueDate: string, now: Date = new Date()): string {
  const left = daysBetween(vnToday(now), dueDate);
  if (left < 0) return 'Đã hết hạn';
  if (left === 0) return 'Hạn cuối hôm nay';
  return `Còn ${left} ngày`;
}

export function formatFileSize(bytes: number | null): string {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Rút gọn tên tỉnh cho thẻ nhỏ: "Thành phố Hồ Chí Minh" → "Hồ Chí Minh", "Tỉnh Bắc Ninh" → "Bắc Ninh". */
export const shortProvince = (name: string) => name.replace(/^(Thành phố|Tỉnh)\s+/, '');

/** Số theo kiểu Việt Nam: 12.345. Dùng hàm này thay vì gọi toLocaleString rải rác. */
export const formatNumber = (n: number) => n.toLocaleString('vi-VN');
