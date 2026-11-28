import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { pageItems } from '@/lib/page-items';

type Props = { page: number; totalPages: number; onChange: (page: number) => void; className?: string };

export function Pagination({ page, totalPages, onChange, className }: Props) {
  if (totalPages <= 1) return null;
  const btn = 'flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm';
  return (
    <nav aria-label="Phân trang" className={cn('flex flex-wrap items-center justify-center gap-1.5', className)}>
      <button type="button" className={cn(btn, 'border-slate-300 bg-white disabled:opacity-40')} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Trang trước">
        <ChevronLeft className="size-4" />
      </button>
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
            className={cn(btn, p === page ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white hover:bg-slate-50')}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className={cn(btn, 'border-slate-300 bg-white disabled:opacity-40')} disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Trang sau">
        <ChevronRight className="size-4" />
      </button>
    </nav>
  );
}
