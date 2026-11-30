import type { ReactNode } from 'react';
import { formatNumber } from '@/lib/format';

/** Thẻ số liệu: nhãn + số lớn (+ ghi chú). role=group + aria-label để trình đọc màn hình đọc thành cặp. */
export function StatCard({ label, value, hint, icon }: { label: string; value: number; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex items-start justify-between gap-2 text-sm text-slate-500">
        <span className="min-w-0">{label}</span>
        {icon && <span className="text-slate-400" aria-hidden="true">{icon}</span>}
      </div>
      <p className="mt-1 text-2xl font-bold sm:text-3xl tabular-nums text-slate-900">{formatNumber(value)}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
