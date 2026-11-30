import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Tiêu đề một mục nội dung (có vạch cam bên trái) — dùng chung ở trang tin, trang công ty, thẻ xem nhanh…
 * size="sm" cho chỗ hẹp (thẻ xem nhanh).
 */
export function SectionTitle({ children, size = 'md', as: Tag = 'h2', className }: { children: ReactNode; size?: 'sm' | 'md'; as?: 'h2' | 'h3'; className?: string }) {
  return <Tag className={cn('border-l-4 border-accent-500 pl-3 font-semibold text-slate-900', size === 'md' ? 'mb-3 text-lg' : 'mb-1.5 text-base', className)}>{children}</Tag>;
}

/** Đầu một khối lớn ở trang công khai (trang chủ…): tiêu đề + liên kết/nút bên phải. */
export function SectionHeader({ id, title, action, className }: { id?: string; title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-center justify-between gap-3', className)}>
      <h2 id={id} className="text-xl font-bold text-slate-900 sm:text-2xl">
        {title}
      </h2>
      {action}
    </div>
  );
}
