import { z } from 'zod';
import { IsoDateTime, PageMeta, YmdDate } from './common';
import { ApplicationStatus, Gender, JobStatus } from './enums';

export const StatusHistory = z.object({
  fromStatus: ApplicationStatus.nullable(),
  toStatus: ApplicationStatus,
  note: z.string().nullable(),
  createdAt: IsoDateTime,
});
export type StatusHistory = z.infer<typeof StatusHistory>;

/** Lịch phỏng vấn của 1 hồ sơ (backend: interview-view.ts). */
export const Interview = z.object({
  id: z.number().int(),
  applicationId: z.number().int(),
  scheduledAt: IsoDateTime,
  durationMinutes: z.number().int(),
  mode: z.enum(['ONSITE', 'ONLINE']),
  locationOrLink: z.string(),
  note: z.string().nullable(),
  status: z.enum(['SCHEDULED', 'CANCELLED']),
  cancelReason: z.string().nullable(),
  createdAt: IsoDateTime,
  modifiedAt: IsoDateTime.nullable(),
});
export type Interview = z.infer<typeof Interview>;

const InterviewBase = Interview.pick({ id: true, applicationId: true, scheduledAt: true, durationMinutes: true, mode: true, locationOrLink: true, note: true, status: true, cancelReason: true });

/** GET /employer/interviews — lịch của công ty. */
export const EmployerInterviewItem = InterviewBase.extend({
  application: z.object({ id: z.number().int(), status: ApplicationStatus }),
  job: z.object({ id: z.number().int(), title: z.string() }),
  candidate: z.object({ fullName: z.string() }),
});
export type EmployerInterviewItem = z.infer<typeof EmployerInterviewItem>;
export const EmployerInterviews = z.object({ items: z.array(EmployerInterviewItem), meta: z.object({ from: YmdDate, to: YmdDate }) });
export type EmployerInterviews = z.infer<typeof EmployerInterviews>;

/** GET /interviews/mine — lịch sắp tới của ứng viên. */
export const MyInterviewItem = InterviewBase.extend({
  job: z.object({ id: z.number().int(), title: z.string(), slug: z.string() }),
  company: z.object({ name: z.string(), slug: z.string() }),
});
export const MyInterviews = z.object({ items: z.array(MyInterviewItem) });
export type MyInterviews = z.infer<typeof MyInterviews>;

/** Hồ sơ của ứng viên (GET /applications/mine). */
export const MyApplication = z.object({
  id: z.number().int(),
  status: ApplicationStatus,
  cvTitle: z.string().nullable(),
  coverLetter: z.string().nullable(),
  createdAt: IsoDateTime,
  modifiedAt: IsoDateTime,
  job: z.object({ id: z.number().int(), title: z.string(), slug: z.string(), status: JobStatus }),
  company: z.object({ name: z.string(), slug: z.string(), logoUrl: z.string().nullable() }),
});
export type MyApplication = z.infer<typeof MyApplication>;

export const MyApplicationDetail = MyApplication.extend({ history: z.array(StatusHistory), interviews: z.array(Interview) });
export type MyApplicationDetail = z.infer<typeof MyApplicationDetail>;

/** Một dòng trong bảng ứng viên theo tin (NTD). */
export const ApplicantRow = z.object({
  id: z.number().int(),
  status: ApplicationStatus,
  cvTitle: z.string().nullable(),
  createdAt: IsoDateTime,
  employerNote: z.string().nullable(),
  candidateId: z.number().int(),
  fullName: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  headline: z.string().nullable(),
  yearsExp: z.number().int().nullable(),
  avatarUrl: z.string().nullable(),
});
export type ApplicantRow = z.infer<typeof ApplicantRow>;

export const ApplicantsPage = z.object({
  items: z.array(ApplicantRow),
  meta: PageMeta.extend({ statusCounts: z.partialRecord(ApplicationStatus, z.number().int()) }),
});
export type ApplicantsPage = z.infer<typeof ApplicantsPage>;

export const EmployerApplicationDetail = z.object({
  id: z.number().int(),
  status: ApplicationStatus,
  cvTitle: z.string().nullable(),
  cvFileName: z.string().nullable(),
  coverLetter: z.string().nullable(),
  employerNote: z.string().nullable(),
  viewedAt: IsoDateTime.nullable(),
  createdAt: IsoDateTime,
  job: z.object({ id: z.number().int(), title: z.string(), slug: z.string() }),
  candidate: z.object({
    id: z.number().int(),
    fullName: z.string(),
    email: z.string(),
    phone: z.string().nullable(),
    gender: Gender.nullable(),
    dob: YmdDate.nullable(),
    headline: z.string().nullable(),
    yearsExp: z.number().int().nullable(),
    desiredSalary: z.number().int().nullable(),
    provinceName: z.string().nullable(),
    avatarUrl: z.string().nullable(),
  }),
  history: z.array(StatusHistory),
  interviews: z.array(Interview),
});
export type EmployerApplicationDetail = z.infer<typeof EmployerApplicationDetail>;

export const SavedJob = z.object({
  id: z.number().int(),
  slug: z.string(),
  title: z.string(),
  salaryMin: z.number().int().nullable(),
  salaryMax: z.number().int().nullable(),
  salaryNegotiable: z.boolean(),
  dueDate: YmdDate.nullable(),
  savedAt: IsoDateTime,
  isOpen: z.boolean(),
  provinces: z.array(z.string()),
  company: z.object({ name: z.string(), slug: z.string(), logoUrl: z.string().nullable() }),
});
export type SavedJob = z.infer<typeof SavedJob>;
