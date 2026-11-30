import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories } from '@/hooks/use-catalog';

const PER_PAGE = 6;

/**
 * Cột ngành nghề bên trái banner (máy tính): 6 ngành mỗi trang, mũi tên chuyển trang "1/4".
 * Cao bằng banner và luôn giữ chỗ cho đủ 6 dòng → trang cuối ít ngành cũng không co lại, nút không đổi chỗ.
 */
export function CategoryMenu() {
  const categories = useCategories();
  const [page, setPage] = useState(0);
  const list = categories.data ?? [];
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const items = list.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  return (
    <nav aria-label="Ngành nghề" className="flex h-full flex-col rounded-2xl bg-white p-2 text-slate-800 shadow-sm">
      <ul className="min-h-0 flex-1">
        {categories.isPending
          ? Array.from({ length: PER_PAGE }, (_, i) => (
              <li key={i} className="flex h-11 items-center px-3">
                <Skeleton className="h-4 w-40" />
              </li>
            ))
          : items.map((c) => (
              <li key={c.id}>
                <Link to={`/viec-lam?categoryId=${c.id}`} className="group flex h-11 items-center justify-between rounded-lg px-3 text-sm font-medium hover:bg-brand-50 hover:text-brand-700">
                  <span className="truncate">{c.name}</span>
                  <ChevronRight className="size-4 shrink-0 text-slate-400 group-hover:text-brand-600" aria-hidden="true" />
                </Link>
              </li>
            ))}
      </ul>
      <div className="mt-1 flex items-center justify-between border-t border-slate-100 px-3 pt-2 pb-1 text-sm text-slate-500">
        <span className="tabular-nums">
          {page + 1}/{pages}
        </span>
        <div className="flex gap-2">
          <PageButton label="Ngành nghề trang trước" disabled={page === 0} onClick={() => setPage((p) => p - 1)} icon={<ChevronLeft className="size-4" />} />
          <PageButton label="Ngành nghề trang sau" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} icon={<ChevronRight className="size-4" />} />
        </div>
      </div>
    </nav>
  );
}

export function PageButton({ label, disabled, onClick, icon }: { label: string; disabled?: boolean; onClick: () => void; icon: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-8 shrink-0 items-center justify-center rounded-full border border-brand-200 text-brand-700 hover:bg-brand-50 disabled:border-slate-200 disabled:text-slate-300 disabled:hover:bg-transparent"
    >
      {icon}
    </button>
  );
}
