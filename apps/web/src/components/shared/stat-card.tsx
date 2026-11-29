import type { ReactNode } from 'react';

/** Thẻ số liệu: nhãn + số lớn (+ ghi chú). role=group + aria-label để trình đọc màn hình đọc thành cặp. */
export function StatCard({ label, value, hint, icon }: { label: string; value: number; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>{label}</span>
        {icon && <span className="text-slate-400" aria-hidden="true">{icon}</span>}
      </div>
      <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">{value.toLocaleString('vi-VN')}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
