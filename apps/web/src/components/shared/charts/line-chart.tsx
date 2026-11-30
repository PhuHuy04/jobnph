import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DayPoint } from '@/api/schemas/stats';
import { formatDayLabel, sumCounts } from '@/lib/stats';
import { formatDate, formatNumber } from '@/lib/format';

const BRAND = '#2547d0'; // brand-600 — đã kiểm bằng validator dataviz (tương phản ≥ 3:1 trên nền trắng)

type Props = { title: string; points: DayPoint[]; unit: string; emptyText: string };

/**
 * Biểu đồ đường 1 chuỗi theo ngày (không cần chú giải — tiêu đề đã gọi tên).
 * Có tooltip theo con trỏ, và bảng số liệu ẩn (sr-only) cho trình đọc màn hình.
 */
export function DailyLineChart({ title, points, unit, emptyText }: Props) {
  const empty = sumCounts(points) === 0;
  const tickEvery = Math.max(1, Math.ceil(points.length / 8));
  return (
    <figure className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <figcaption>
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      </figcaption>
      <div className="relative mt-3 h-56">
        <div className="size-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 224 }}>
          <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
            <CartesianGrid stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="date" tickFormatter={formatDayLabel} interval={tickEvery - 1} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#cbd5e1' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} width={40} />
            <Tooltip
              cursor={{ stroke: '#94a3b8', strokeDasharray: '3 3' }}
              labelFormatter={(d) => formatDate(String(d))}
              formatter={(v) => [`${formatNumber(Number(v))} ${unit}`, '']}
              separator=""
            />
            <Line type="monotone" dataKey="count" stroke={BRAND} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
        </div>
        {empty && <p className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">{emptyText}</p>}
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead><tr><th scope="col">Ngày</th><th scope="col">Số {unit}</th></tr></thead>
        <tbody>{points.map((p) => <tr key={p.date}><td>{formatDate(p.date)}</td><td>{p.count}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
