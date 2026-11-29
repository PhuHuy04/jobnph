import type { ApplicationStatus } from '@/api/schemas/enums';
import type { DayPoint, StatsDays } from '@/api/schemas/stats';
import { labels } from './labels';

export const STATS_DAYS: StatsDays[] = [7, 30, 90];
export const parseDays = (v: string | null): StatsDays => (v === '7' ? 7 : v === '90' ? 90 : 30);

/** '2026-11-28' → '28/11' (nhãn trục ngày). */
export const formatDayLabel = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;

export const sumCounts = (points: DayPoint[]) => points.reduce((a, p) => a + p.count, 0);

const ORDER: ApplicationStatus[] = ['APPLIED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN'];

/**
 * Số hồ sơ theo trạng thái + phần trăm. Làm tròn bằng "phần dư lớn nhất" để tổng luôn đúng 100
 * (làm tròn từng số riêng có thể ra 99 hoặc 101).
 */
export function statusBreakdown(by: Record<ApplicationStatus, number>) {
  const total = ORDER.reduce((a, s) => a + (by[s] ?? 0), 0);
  const raw = ORDER.map((s) => (total ? ((by[s] ?? 0) * 100) / total : 0));
  const percent = raw.map(Math.floor);
  let left = total ? 100 - percent.reduce((a, b) => a + b, 0) : 0;
  const byRemainder = raw.map((r, i) => ({ i, rem: r - Math.floor(r) })).sort((a, b) => b.rem - a.rem);
  for (const { i } of byRemainder) {
    if (left <= 0) break;
    percent[i] += 1;
    left -= 1;
  }
  return ORDER.map((status, i) => ({ status, label: labels.applicationStatus[status], count: by[status] ?? 0, percent: percent[i] }));
}
