/**
 * Chỉ cho phép quay lại đường dẫn NỘI BỘ sau khi đăng nhập.
 * Chặn: '//evil.com' (trình duyệt hiểu là https://evil.com), 'https://…', '/\evil.com', 'javascript:'…
 * Nếu không chặn, kẻ xấu gửi link /dang-nhap?redirect=//trang-gia-mao → người dùng đăng nhập xong bị đưa sang trang lừa đảo.
 */
export function safeRedirect(raw: string | null | undefined, fallback: string): string {
  if (!raw || !raw.startsWith('/')) return fallback;
  if (raw.startsWith('//') || raw.includes('\\')) return fallback;
  // Ký tự điều khiển (tab, xuống dòng…) bị trình duyệt bỏ khi phân tích URL: '/\t/evil.com' thành '//evil.com'
  if (hasControlChar(raw)) return fallback;
  return raw;
}

/** Có ký tự điều khiển ASCII (mã 0–31 hoặc 127)? */
function hasControlChar(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 32 || c === 127) return true;
  }
  return false;
}
