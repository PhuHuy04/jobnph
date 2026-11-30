import type { ReactNode } from 'react';
import { formatNumber } from '@/lib/format';

type Row = { key: string | number; label: ReactNode; value: number; note?: string };

/**
 * Biểu đồ thanh ngang dạng BẢNG: vừa là biểu đồ (thanh tỉ lệ) vừa là bảng số liệu thật
 * → trình đọc màn hình đọc được, không cần bảng dự phòng riêng. 1 màu duy nhất (không mã hóa danh tính bằng màu).
 */
export function BarTable({ title, rows, valueHeader }: { title: string; rows: Row[]; valueHeader: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <table className="w-full text-sm">
        <caption className="mb-3 text-left text-sm font-semibold text-slate-900">{title}</caption>
        <thead className="sr-only">
          <tr><th scope="col">Mục</th><th scope="col">{valueHeader}</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="w-2/5 py-1.5 pr-3 text-left font-normal text-slate-700">{r.label}</th>
              <td className="py-1.5">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 flex-1 rounded-full bg-slate-100" aria-hidden="true">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 4 : 0 }} />
                  </div>
                  <span className="w-20 text-right tabular-nums text-slate-700">{formatNumber(r.value)}{r.note && <span className="text-xs text-slate-400"> {r.note}</span>}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
