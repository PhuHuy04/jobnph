import { api } from '../client';
import type { ApplicantsPage, EmployerApplicationDetail, EmployerInterviews, Interview } from '../schemas/applications';
import type { Paginated } from '../schemas/common';
import type { MyCompany } from '../schemas/companies';
import type { ApplicationStatus } from '../schemas/enums';
import type { EmployerJobDetail, EmployerJobRow } from '../schemas/jobs';
import type { AddressBody, ApplicationParams, CompanyBody, CreateCompanyBody, EmployerJobParams, InterviewBody, JobBody } from './types';

const upload = (path: string, file: File) => {
  const fd = new FormData();
  fd.append('file', file);
  return api.post<{ logoUrl?: string; coverUrl?: string }>(path, fd).then((r) => r.data);
};

// Công ty
export const getMyCompany = () => api.get<MyCompany>('/companies/mine').then((r) => r.data);
export const createCompany = (body: CreateCompanyBody) => api.post<MyCompany>('/companies', body).then((r) => r.data);
export const updateCompany = (body: Partial<CompanyBody>) => api.patch<MyCompany>('/companies/mine', body).then((r) => r.data);
export const setAddresses = (addresses: AddressBody[]) =>
  api.put('/companies/mine/addresses', { addresses }).then((r) => r.data);
export const uploadLogo = (file: File) => upload('/companies/mine/logo', file);
export const uploadCover = (file: File) => upload('/companies/mine/cover', file);
export const removeLogo = () => api.delete<{ logoUrl: null }>('/companies/mine/logo').then((r) => r.data);
export const removeCover = () => api.delete<{ coverUrl: null }>('/companies/mine/cover').then((r) => r.data);

// Tin tuyển dụng
export const getEmployerJobs = (params: EmployerJobParams) =>
  api.get<Paginated<EmployerJobRow>>('/employer/jobs', { params }).then((r) => r.data);
export const getEmployerJob = (id: number) => api.get<EmployerJobDetail>(`/employer/jobs/${id}`).then((r) => r.data);
export const createJob = (body: JobBody) => api.post<EmployerJobDetail>('/employer/jobs', body).then((r) => r.data);
export const updateJob = (id: number, body: Partial<JobBody>) =>
  api.patch<EmployerJobDetail>(`/employer/jobs/${id}`, body).then((r) => r.data);
export const submitJob = (id: number) => api.post(`/employer/jobs/${id}/submit`).then((r) => r.data);
export const closeJob = (id: number) => api.post(`/employer/jobs/${id}/close`).then((r) => r.data);
export const duplicateJob = (id: number) => api.post<{ id: number }>(`/employer/jobs/${id}/duplicate`).then((r) => r.data);
export const deleteJob = (id: number) => api.delete(`/employer/jobs/${id}`).then(() => undefined);

// Hồ sơ ứng tuyển
export const getApplicants = (jobId: number, params: ApplicationParams) =>
  api.get<ApplicantsPage>(`/employer/jobs/${jobId}/applications`, { params }).then((r) => r.data);
export const getEmployerApplication = (id: number) =>
  api.get<EmployerApplicationDetail>(`/employer/applications/${id}`).then((r) => r.data);
export const changeStatus = (id: number, status: ApplicationStatus, note?: string) =>
  api.patch(`/employer/applications/${id}/status`, { status, note: note || undefined }).then((r) => r.data);
export const saveNote = (id: number, note: string) =>
  api.patch(`/employer/applications/${id}/note`, { note }).then((r) => r.data);
export const applicationCvPath = (id: number) => `/employer/applications/${id}/cv`;

// Phỏng vấn
export const scheduleInterview = (applicationId: number, body: InterviewBody) =>
  api.post<Interview>(`/employer/applications/${applicationId}/interviews`, body).then((r) => r.data);
export const updateInterview = (id: number, body: Partial<InterviewBody>) =>
  api.patch<Interview>(`/employer/interviews/${id}`, body).then((r) => r.data);
export const cancelInterview = (id: number, reason: string) =>
  api.post<Interview>(`/employer/interviews/${id}/cancel`, { reason }).then((r) => r.data);
export const getEmployerInterviews = (params: { from?: string; to?: string } = {}) =>
  api.get<EmployerInterviews>('/employer/interviews', { params }).then((r) => r.data);
