import { api } from '../client';
import type { MyApplication, MyApplicationDetail, MyInterviews } from '../schemas/applications';
import type { Paginated } from '../schemas/common';
import type { ApplicationParams, ApplyBody } from './types';

export const apply = (body: ApplyBody) => api.post<MyApplication>('/applications', body).then((r) => r.data);
export const getMyApplications = (params: ApplicationParams) =>
  api.get<Paginated<MyApplication>>('/applications/mine', { params }).then((r) => r.data);
export const getMyApplication = (id: number) =>
  api.get<MyApplicationDetail>(`/applications/mine/${id}`).then((r) => r.data);
export const withdraw = (id: number) =>
  api.post<MyApplication>(`/applications/mine/${id}/withdraw`).then((r) => r.data);
export const getAppliedJobIds = () => api.get<number[]>('/applications/mine/job-ids').then((r) => r.data);
export const getMyInterviews = () => api.get<MyInterviews>('/interviews/mine').then((r) => r.data);
