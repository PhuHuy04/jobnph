import { z } from 'zod';
import { YmdDate } from './common';
import { ApplicationStatus } from './enums';

export const DayPoint = z.object({ date: YmdDate, count: z.number().int() });
export type DayPoint = z.infer<typeof DayPoint>;
export type StatsDays = 7 | 30 | 90;

export const EmployerStats = z.object({
  days: z.number().int(),
  openJobs: z.number().int(),
  totalViews: z.number().int(),
  applicationsByStatus: z.record(ApplicationStatus, z.number().int()),
  applicationsPerDay: z.array(DayPoint),
  topJobs: z.array(z.object({ id: z.number().int(), title: z.string(), applicationCount: z.number().int(), viewCount: z.number().int() })),
});
export type EmployerStats = z.infer<typeof EmployerStats>;

export const AdminStats = z.object({
  days: z.number().int(),
  totals: z.object({
    users: z.number().int(), candidates: z.number().int(), employers: z.number().int(), companies: z.number().int(),
    verifiedCompanies: z.number().int(), publishedJobs: z.number().int(), applications: z.number().int(),
  }),
  pending: z.object({ companies: z.number().int(), jobs: z.number().int() }),
  newUsersPerDay: z.array(DayPoint),
  newJobsPerDay: z.array(DayPoint),
  applicationsPerDay: z.array(DayPoint),
  topCategories: z.array(z.object({ id: z.number().int(), name: z.string(), jobCount: z.number().int() })),
});
export type AdminStats = z.infer<typeof AdminStats>;
