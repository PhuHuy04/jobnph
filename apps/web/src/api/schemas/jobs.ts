import { z } from 'zod';
import { Skill } from './catalog';
import { IsoDateTime, YmdDate } from './common';
import { CompanySize, JobLevel, JobStatus, WorkType } from './enums';

const Salary = {
  salaryMin: z.number().int().nullable(),
  salaryMax: z.number().int().nullable(),
  salaryNegotiable: z.boolean(),
};

/** Thẻ việc làm trong danh sách tìm kiếm / tin liên quan. */
export const JobCard = z.object({
  id: z.number().int(),
  slug: z.string(),
  title: z.string(),
  ...Salary,
  dueDate: YmdDate.nullable(),
  publishedAt: IsoDateTime.nullable(),
  level: JobLevel,
  workType: WorkType,
  experienceMin: z.number().int(),
  viewCount: z.number().int(),
  provinces: z.array(z.string()),
  company: z.object({ id: z.number().int(), name: z.string(), slug: z.string(), logoUrl: z.string().nullable() }),
});
export type JobCard = z.infer<typeof JobCard>;

export const JobLocation = z.object({
  provinceId: z.number().int(),
  provinceName: z.string(),
  wardId: z.number().int().nullable(),
  wardName: z.string().nullable(),
  address: z.string(),
});
export type JobLocation = z.infer<typeof JobLocation>;

/** Chi tiết tin (công khai). */
export const JobDetail = z.object({
  id: z.number().int(),
  slug: z.string(),
  title: z.string(),
  ...Salary,
  dueDate: YmdDate.nullable(),
  publishedAt: IsoDateTime.nullable(),
  viewCount: z.number().int(),
  createdAt: IsoDateTime,
  modifiedAt: IsoDateTime,
  description: z.string(),
  requirement: z.string().nullable(),
  benefit: z.string().nullable(),
  level: JobLevel,
  experienceMin: z.number().int(),
  quantity: z.number().int(),
  workType: WorkType,
  qualification: z.string().nullable(),
  workingTime: z.string().nullable(),
  category: z.object({ id: z.number().int(), name: z.string(), slug: z.string() }),
  company: z.object({
    id: z.number().int(),
    name: z.string(),
    slug: z.string(),
    logoUrl: z.string().nullable(),
    size: CompanySize.nullable(),
    website: z.string().nullable(),
  }),
  locations: z.array(JobLocation),
  skills: z.array(Skill),
});
export type JobDetail = z.infer<typeof JobDetail>;

const EmployerJobBase = {
  id: z.number().int(),
  slug: z.string(),
  title: z.string(),
  status: JobStatus,
  rejectReason: z.string().nullable(),
  ...Salary,
  dueDate: YmdDate.nullable(),
  publishedAt: IsoDateTime.nullable(),
  viewCount: z.number().int(),
  createdAt: IsoDateTime,
  modifiedAt: IsoDateTime,
};

export const EmployerJobRow = z.object({ ...EmployerJobBase, applicationCount: z.number().int() });
export type EmployerJobRow = z.infer<typeof EmployerJobRow>;

export const EmployerJobDetail = JobDetail.extend({
  status: JobStatus,
  rejectReason: z.string().nullable(),
  applicationCount: z.number().int(),
});
export type EmployerJobDetail = z.infer<typeof EmployerJobDetail>;

export const AdminJobRow = z.object({ ...EmployerJobBase, company: z.object({ name: z.string(), slug: z.string() }) });
export type AdminJobRow = z.infer<typeof AdminJobRow>;
