import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { pageItems } from '@/lib/page-items';
import { NextButton, PrevButton } from './icon-button';

type Props = { page: number; totalPages: number; onChange: (page: number) => void; className?: string; label?: string };

/**
 * Phân trang dùng chung cho MỌI danh sách (việc làm, công ty, đánh giá, quản trị…):
 * mũi tên trước/sau + số trang có dấu "…". Không tự làm kiểu phân trang khác.
 */
export function Pagination({ page, totalPages, onChange, className, label = 'Phân trang' }: Props) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={label} className={cn('flex flex-wrap items-center justify-center gap-1.5', className)}>
      <PrevButton label="Trang trước" disabled={page <= 1} onClick={() => onChange(page - 1)} />
      {pageItems(page, totalPages).map((p, i) =>
        p === '…' ? (
          <span key={`gap-${i}`} className="px-1 text-slate-400">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={cn(
              'flex h-9 min-w-9 items-center justify-center rounded-full px-2.5 text-sm font-medium tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none',
              p === page ? 'bg-brand-700 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700',
            )}
          >
            {formatNumber(p)}
          </button>
        ),
      )}
      <NextButton label="Trang sau" disabled={page >= totalPages} onClick={() => onChange(page + 1)} />
    </nav>
  );
}
