import DOMPurify from 'dompurify';
import { useMemo } from 'react';
import { cn } from '@/lib/cn';

const ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'blockquote', 'a', 'code', 'pre', 'hr'];

/**
 * Hiển thị HTML từ API (mô tả tin, mô tả công ty).
 * Backend đã lọc bằng sanitize-html; ở đây lọc thêm lần nữa bằng DOMPurify (phòng thủ nhiều lớp):
 * nếu một ngày backend quên lọc, trình duyệt vẫn không chạy mã độc.
 */
export function RichText({ html, className }: { html: string | null | undefined; className?: string }) {
  const clean = useMemo(
    () => (html ? DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR: ['href', 'target', 'rel'] }) : ''),
    [html],
  );
  if (!clean) return null;
  return <div className={cn('rich-text', className)} dangerouslySetInnerHTML={{ __html: clean }} />;
}
