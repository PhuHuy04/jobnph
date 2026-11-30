import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Megaphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getCompanies } from '@/api/endpoints/companies';
import { searchJobs } from '@/api/endpoints/jobs';
import { qk } from '@/api/query-keys';
import { cn } from '@/lib/cn';
import { ANNOUNCEMENTS, type Announcement } from './announcements';

const TONE: Record<Announcement['tone'], string> = {
  accent: 'bg-accent-500 text-white',
  green: 'bg-emerald-500 text-white',
  sky: 'bg-sky-500 text-white',
  violet: 'bg-violet-500 text-white',
  amber: 'bg-amber-400 text-amber-950',
};
export const ROTATE_MS = 5000;
const COUNT_PARAMS = { page: 1, limit: 1 };

/**
 * Thanh thông báo chạy ở đầu mọi trang: cứ 5 giây chuyển sang tin kế tiếp (trượt lên).
 * Dừng khi di chuột / focus vào thanh để người dùng kịp đọc; người bật "giảm chuyển động" thì không tự chạy.
 */
export function AnnouncementBar({ items = ANNOUNCEMENTS }: { items?: Announcement[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const jobs = useQuery({ queryKey: qk.jobs.search(COUNT_PARAMS), queryFn: () => searchJobs(COUNT_PARAMS), staleTime: 5 * 60_000 });
  const companies = useQuery({ queryKey: qk.companies.list(COUNT_PARAMS), queryFn: () => getCompanies(COUNT_PARAMS), staleTime: 5 * 60_000 });

  useEffect(() => {
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (paused || reduce || items.length < 2) return;
    const t = window.setTimeout(() => setI((x) => (x + 1) % items.length), ROTATE_MS);
    return () => window.clearTimeout(t);
  }, [i, paused, items.length]);

  if (!items.length) return null;
  const a = items[i % items.length]!;
  const fmt = (n: number | undefined) => (n === undefined ? 'Hàng nghìn' : n.toLocaleString('vi-VN'));
  const text = a.text.replace('{jobs}', fmt(jobs.data?.meta.total)).replace('{companies}', fmt(companies.data?.meta.total));
  const go = (d: number) => setI((x) => (x + d + items.length) % items.length);

  return (
    <div
      role="region"
      aria-label="Thông báo"
      className="border-b border-white/10 bg-brand-900 text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="mx-auto flex h-9 max-w-7xl items-center gap-2 px-4 text-sm">
        <Megaphone className="hidden size-4 shrink-0 text-accent-400 sm:block" aria-hidden="true" />
        <div className="relative min-w-0 flex-1 overflow-hidden" aria-live="polite">
          <p key={i} className="ticker-in flex items-center gap-2 whitespace-nowrap">
            <span className={cn('shrink-0 rounded px-1.5 py-px text-[11px] font-bold uppercase', TONE[a.tone])}>{a.tag}</span>
            {a.to ? (
              // Trên điện thoại cả dòng là một liên kết (không đủ chỗ cho nút riêng)
              <Link to={a.to} className="truncate text-brand-50 hover:text-white">
                {text}
              </Link>
            ) : (
              <span className="truncate text-brand-50">{text}</span>
            )}
            {a.to && a.cta && (
              <Link to={a.to} className="hidden shrink-0 font-semibold text-accent-300 hover:text-accent-200 hover:underline sm:inline">
                {a.cta} →
              </Link>
            )}
          </p>
        </div>
        <span className="hidden w-8 shrink-0 text-right text-xs text-brand-200 tabular-nums sm:inline">
          {(i % items.length) + 1}/{items.length}
        </span>
        <div className="hidden shrink-0 items-center sm:flex">
          <button type="button" className="flex size-8 items-center justify-center rounded-md text-brand-200 hover:bg-white/10 hover:text-white" aria-label="Thông báo trước" onClick={() => go(-1)}>
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" className="flex size-8 items-center justify-center rounded-md text-brand-200 hover:bg-white/10 hover:text-white" aria-label="Thông báo sau" onClick={() => go(1)}>
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
