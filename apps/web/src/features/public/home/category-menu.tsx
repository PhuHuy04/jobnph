import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/card';
import { NextButton, PrevButton } from '@/components/ui/icon-button';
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
    <Card as="nav" aria-label="Ngành nghề" className="flex h-full flex-col p-2 text-slate-800 sm:p-2">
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
          <PrevButton size="sm" label="Ngành nghề trang trước" disabled={page === 0} onClick={() => setPage((p) => p - 1)} />
          <NextButton size="sm" label="Ngành nghề trang sau" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} />
        </div>
      </div>
    </Card>
  );
}
