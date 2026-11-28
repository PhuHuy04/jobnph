import type { StatsDays } from '@/api/schemas/stats';
import { STATS_DAYS } from '@/lib/stats';
import { cn } from '@/lib/cn';

export function DaysPicker({ value, onChange }: { value: StatsDays; onChange: (d: StatsDays) => void }) {
  return (
    <div role="group" aria-label="Khoảng thời gian" className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
      {STATS_DAYS.map((d) => (
        <button
          key={d}
          type="button"
          aria-pressed={d === value}
          onClick={() => onChange(d)}
          className={cn('rounded-md px-3 py-1.5 text-sm font-medium', d === value ? 'bg-brand-700 text-white' : 'text-slate-600 hover:bg-slate-100')}
        >
          {d} ngày
        </button>
      ))}
    </div>
  );
}
