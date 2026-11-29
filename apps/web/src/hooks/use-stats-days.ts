import { useSearchParams } from 'react-router';
import type { StatsDays } from '@/api/schemas/stats';
import { parseDays } from '@/lib/stats';

/** Khoảng 7/30/90 ngày lưu ở URL (?days=) để tải lại / chia sẻ link vẫn giữ. */
export function useStatsDays(): [StatsDays, (d: StatsDays) => void] {
  const [params, setParams] = useSearchParams();
  return [parseDays(params.get('days')), (d) => setParams((p) => (p.set('days', String(d)), p), { replace: true })];
}
