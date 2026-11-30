import { useScrollHints } from '@/hooks/use-scroll-hints';
import { cn } from '@/lib/cn';

type Chip<K extends string> = { key: K; label: string };

/** Nhóm nút chọn một (chip tròn) cuộn ngang được trên điện thoại — dùng cho bộ lọc nhanh. */
export function ChipGroup<K extends string>({ chips, value, onChange, label, className }: { chips: Chip<K>[]; value: K; onChange: (k: K) => void; label: string; className?: string }) {
  const ref = useScrollHints<HTMLDivElement>(value);
  return (
    <div ref={ref} role="group" aria-label={label} className={cn('scroll-hints flex min-w-0 gap-2 overflow-x-auto py-1', className)}>
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          aria-pressed={c.key === value}
          onClick={() => onChange(c.key)}
          className={cn(
            'shrink-0 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none',
            c.key === value ? 'bg-brand-700 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
