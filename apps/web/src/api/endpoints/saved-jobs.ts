import { api } from '../client';
import type { SavedJob } from '../schemas/applications';
import type { Paginated } from '../schemas/common';
import type { PageParams } from './types';

export const getSavedJobs = (params: PageParams) =>
  api.get<Paginated<SavedJob>>('/saved-jobs', { params }).then((r) => r.data);
export const getSavedJobIds = () => api.get<number[]>('/saved-jobs/ids').then((r) => r.data);
export const saveJob = (jobId: number) => api.put(`/saved-jobs/${jobId}`).then(() => undefined);
export const unsaveJob = (jobId: number) => api.delete(`/saved-jobs/${jobId}`).then(() => undefined);
