/**
 * Chỉ cho phép quay lại đường dẫn NỘI BỘ sau khi đăng nhập.
 * Chặn: '//evil.com' (trình duyệt hiểu là https://evil.com), 'https://…', '/\evil.com', 'javascript:'…
 * Nếu không chặn, kẻ xấu gửi link /dang-nhap?redirect=//trang-gia-mao → người dùng đăng nhập xong bị đưa sang trang lừa đảo.
 */
export function safeRedirect(raw: string | null | undefined, fallback: string): string {
  if (!raw || !raw.startsWith('/')) return fallback;
  if (raw.startsWith('//') || raw.includes('\\')) return fallback;
  return raw;
}
