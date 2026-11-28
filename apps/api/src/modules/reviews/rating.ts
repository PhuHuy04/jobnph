/**
 * Làm tròn điểm trung bình 1 chữ số thập phân (null → 0).
 * Cộng epsilon vì số thực: 1.15 * 10 = 11.4999… → nếu không sẽ ra 1.1 thay vì 1.2 như Postgres round().
 */
export function roundRating(avg: number | string | null): number {
  if (avg == null) return 0;
  const n = Number(avg);
  return Math.round((n + Number.EPSILON * 10) * 10) / 10;
}
