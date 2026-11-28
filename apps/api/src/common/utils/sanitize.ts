import sanitizeHtml from 'sanitize-html';

/**
 * Lọc HTML do người dùng nhập (mô tả công ty, mô tả công việc…) để chống XSS:
 * chỉ giữ thẻ định dạng cơ bản, bỏ <script>, onclick, style…
 */
export function sanitizeRichText(html: string | null | undefined): string {
  if (!html) return '';
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'strong', 'em', 'u', 'ul', 'ol', 'li', 'h3', 'h4', 'a'],
    allowedAttributes: { a: ['href', 'target', 'rel'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer nofollow' }),
    },
  }).trim();
}

/** Lấy text thuần (bỏ thẻ) — dùng kiểm tra độ dài nội dung thật. */
export const plainText = (html: string) => sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).trim();
