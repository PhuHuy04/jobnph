import { api } from '../client';
import type { Paginated } from '../schemas/common';
import type { JobCard, JobDetail } from '../schemas/jobs';
import type { JobSearchParams } from './types';

export const searchJobs = (params: JobSearchParams) =>
  api.get<Paginated<JobCard>>('/jobs', { params }).then((r) => r.data);
export const getJob = (slug: string) => api.get<JobDetail>(`/jobs/${encodeURIComponent(slug)}`).then((r) => r.data);
export const getRelatedJobs = (slug: string) =>
  api.get<JobCard[]>(`/jobs/${encodeURIComponent(slug)}/related`).then((r) => r.data);
