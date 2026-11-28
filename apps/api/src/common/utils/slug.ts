/** Bỏ dấu tiếng Việt: "Kế toán Đồ họa" → "Ke toan Do hoa". */
export function stripVietnamese(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/** Chuỗi thân thiện URL: "Kế toán - Kiểm toán" → "ke-toan-kiem-toan". */
export function toSlug(text: string): string {
  return stripVietnamese(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Thêm hậu tố -2, -3… cho đến khi slug chưa bị dùng. */
export async function uniqueSlug(
  base: string,
  exists: (s: string) => Promise<boolean>,
): Promise<string> {
  const root = base || 'item';
  let candidate = root;
  for (let i = 2; await exists(candidate); i++) candidate = `${root}-${i}`;
  return candidate;
}

/** Chuẩn hóa từ khóa tìm kiếm: trim, gộp khoảng trắng. Rỗng → undefined. */
export function normalizeKeyword(q?: string | null): string | undefined {
  const s = (q ?? '').trim().replace(/\s+/g, ' ');
  return s.length ? s : undefined;
}
